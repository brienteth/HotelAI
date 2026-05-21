/**
 * Staff Telegram Bot for OtelAI
 * Handles task assignments, navigation, status tracking, and SLA monitoring
 */

import { latLngToCell, gridRing } from 'h3-js';
import { v4 as uuidv4 } from 'uuid';

export interface Task {
  id: string;
  type: 'cleaning' | 'maintenance' | 'service' | 'emergency';
  roomId: string;
  description: string;
  assignedTo?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdAt: string;
  dueAt: string;
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'rejected';
  slaMinutes: number;
  timeElapsedMinutes: number;
  proofImages?: string[];
}

export interface StaffMember {
  id: string;
  name: string;
  role: 'housekeeping' | 'maintenance' | 'security' | 'concierge';
  telegramId: string;
  reputation: number; // 0-100
  completionRate: number;
  responseTime: number; // avg minutes
  currentLocation?: { lat: number; lng: number };
  assignedTasks: string[];
}

// In-memory staff and task store (would be DB in prod)
const staffMembers: Map<string, StaffMember> = new Map();
const tasks: Map<string, Task> = new Map();

export function createTask(
  type: Task['type'],
  roomId: string,
  description: string,
  priority: Task['priority'] = 'medium',
  slaMinutes = 30
): Task {
  const task: Task = {
    id: uuidv4(),
    type,
    roomId,
    description,
    priority,
    createdAt: new Date().toISOString(),
    dueAt: new Date(Date.now() + slaMinutes * 60 * 1000).toISOString(),
    status: 'pending',
    slaMinutes,
    timeElapsedMinutes: 0,
  };
  tasks.set(task.id, task);
  return task;
}

export function getNearestStaff(roomLat: number, roomLng: number, role: StaffMember['role']): StaffMember | undefined {
  const roomH3 = latLngToCell(roomLat, roomLng, 9);
  const nearbyH3 = gridRing(roomH3, 2);

  return Array.from(staffMembers.values())
    .filter((staff) => staff.role === role && staff.currentLocation)
    .sort((a, b) => {
      const aH3 = latLngToCell(a.currentLocation!.lat, a.currentLocation!.lng, 9);
      const bH3 = latLngToCell(b.currentLocation!.lat, b.currentLocation!.lng, 9);
      const aDistance = nearbyH3.includes(aH3) ? 1 : 2;
      const bDistance = nearbyH3.includes(bH3) ? 1 : 2;
      return aDistance - bDistance;
    })[0];
}

export function assignTaskToStaff(taskId: string, staffId: string): { ok: boolean; error?: string } {
  const task = tasks.get(taskId);
  const staff = staffMembers.get(staffId);

  if (!task) return { ok: false, error: 'task not found' };
  if (!staff) return { ok: false, error: 'staff not found' };

  task.assignedTo = staffId;
  task.status = 'assigned';
  staff.assignedTasks.push(taskId);

  return { ok: true };
}

export function updateTaskStatus(taskId: string, status: Task['status'], proofImages?: string[]): { ok: boolean; slaStatus?: string } {
  const task = tasks.get(taskId);
  if (!task) return { ok: false };

  task.status = status;
  if (proofImages) task.proofImages = proofImages;

  // Calculate SLA status
  const createdTime = new Date(task.createdAt).getTime();
  const elapsed = (Date.now() - createdTime) / (60 * 1000); // in minutes
  task.timeElapsedMinutes = elapsed;

  let slaStatus = 'on_track';
  if (elapsed > task.slaMinutes) slaStatus = 'exceeded';
  else if (elapsed > task.slaMinutes * 0.8) slaStatus = 'warning';

  return { ok: true, slaStatus };
}

export function getTaskFeedForStaff(staffId: string): Task[] {
  const staff = staffMembers.get(staffId);
  if (!staff) return [];

  return Array.from(tasks.values()).filter((t) => t.assignedTo === staffId || t.status === 'pending').slice(0, 10);
}

export function formatTaskForTelegram(task: Task): string {
  const slaWarning = task.timeElapsedMinutes > task.slaMinutes * 0.8 ? '⚠️ SLA Risk\n' : '';
  const priority = task.priority === 'urgent' ? '🔴' : task.priority === 'high' ? '🟠' : '🟡';

  return `${priority} ${task.type.toUpperCase()}\n\n📍 Oda: ${task.roomId}\n⏱️ SLA: ${Math.round(task.slaMinutes - task.timeElapsedMinutes)} min kaldı\n\n${task.description}\n\n${slaWarning}Status: ${task.status}`;
}

export function handleStaffCommand(telegramId: string, text: string): string {
  const staff = Array.from(staffMembers.values()).find((s) => s.telegramId === telegramId);
  if (!staff) {
    return 'Personel kaydı bulunamadı. Admin ile iletişime geçin.';
  }

  if (text.startsWith('/tasks')) {
    const tasks = getTaskFeedForStaff(staff.id);
    if (tasks.length === 0) return 'Yeni görev yok!';
    return tasks.slice(0, 3).map((t) => formatTaskForTelegram(t)).join('\n\n---\n\n');
  }

  if (text.startsWith('/complete')) {
    const taskId = text.split(' ')[1];
    if (!taskId) return 'Görev ID belirtiniz: /complete TASK_ID';
    const result = updateTaskStatus(taskId, 'completed');
    return result.ok ? `✅ Görev tamamlandı. SLA: ${result.slaStatus}` : 'Görev güncellenemedi.';
  }

  if (text.startsWith('/status')) {
    const assignedCount = staff.assignedTasks.length;
    return `📊 İstatistik\nAtanan Görevler: ${assignedCount}\nBaşarı Oranı: %${Math.round(staff.completionRate * 100)}\nTanınırlık: ${Math.round(staff.reputation)}/100`;
  }

  if (text.startsWith('/nav')) {
    return '🗺️ Navigasyon başlatılıyor...\nEn yakın görev rotası hesaplanıyor.';
  }

  return 'Komutlar: /tasks, /complete TASK_ID, /status, /nav';
}

// Register a staff member
export function registerStaffMember(telegramId: string, name: string, role: StaffMember['role']): StaffMember {
  const staff: StaffMember = {
    id: uuidv4(),
    telegramId,
    name,
    role,
    reputation: 50,
    completionRate: 0.8,
    responseTime: 5,
    assignedTasks: [],
  };
  staffMembers.set(staff.id, staff);
  return staff;
}
