import axios from 'axios';
import { OpacusClient } from './opacus-client';

/**
 * STAFF TELEGRAM BOT
 * 
 * Internal operations system:
 * - Housekeeping task queue
 * - Maintenance tickets
 * - SLA tracking
 * - Proof uploads (photos/completion)
 * - Reputation scoring
 */

const staffBotToken = process.env.STAFF_TELEGRAM_BOT_TOKEN || '';
const staffBotApiBase = staffBotToken ? `https://api.telegram.org/bot${staffBotToken}` : '';

export interface Task {
  taskId: string;
  workerId?: string;
  hotelId: string;
  roomId: string;
  type: 'cleaning' | 'maintenance' | 'inspection' | 'setup' | 'emergency';
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'failed';
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  dueAt: Date;
  assignedAt?: Date;
  completedAt?: Date;
  proofImages?: string[]; // 0G storage hashes
  slaMinutes: number;
  estimatedDuration: number;
}

export interface StaffProfile {
  staffId: string;
  name: string;
  role: 'housekeeping' | 'maintenance' | 'security' | 'concierge' | 'manager';
  hotelId: string;
  reputation: number; // 0-100
  completedTasks: number;
  avgCompletionTime: number;
  reliability: number; // 0-100
}

// In-memory task queue (production: use database)
const taskQueue: Task[] = [];
const staffProfiles: Map<string, StaffProfile> = new Map();

// Sample staff profiles
function initializeSampleStaff() {
  const sampleStaff: StaffProfile[] = [
    {
      staffId: 'staff_001',
      name: 'Ahmet',
      role: 'housekeeping',
      hotelId: 'hotel-001',
      reputation: 95,
      completedTasks: 342,
      avgCompletionTime: 28,
      reliability: 98,
    },
    {
      staffId: 'staff_002',
      name: 'Fatma',
      role: 'housekeeping',
      hotelId: 'hotel-001',
      reputation: 92,
      completedTasks: 287,
      avgCompletionTime: 30,
      reliability: 95,
    },
    {
      staffId: 'staff_003',
      name: 'Mustafa',
      role: 'maintenance',
      hotelId: 'hotel-001',
      reputation: 88,
      completedTasks: 156,
      avgCompletionTime: 45,
      reliability: 92,
    },
  ];

  sampleStaff.forEach((profile) => staffProfiles.set(profile.staffId, profile));
}

export async function sendStaffMessage(staffId: string, text: string, markup?: any) {
  if (!staffBotApiBase) {
    console.debug('[Staff Bot] stub send', staffId, text);
    return { ok: true, stub: true, staffId, text };
  }

  const payload: any = {
    chat_id: staffId,
    text,
    parse_mode: 'Markdown',
  };
  if (markup) {
    payload.reply_markup = markup;
  }

  try {
    const response = await axios.post(`${staffBotApiBase}/sendMessage`, payload);
    return response.data;
  } catch (error) {
    console.error('Staff bot API error:', error);
    return { ok: false, error: String(error) };
  }
}

export async function handleStaffUpdate(update: any, opacus: OpacusClient) {
  const message = update.message;
  if (!message) {
    return { ok: false, reason: 'no message payload' };
  }

  const staffId = String(message.from?.id || 'unknown');
  const text = String(message.text || '').trim();

  // Initialize sample staff
  if (staffProfiles.size === 0) {
    initializeSampleStaff();
  }

  // /start - Staff dashboard
  if (text.startsWith('/start')) {
    const staff = staffProfiles.get(staffId) || { name: 'Çalışan', role: 'staff' };
    const reply = `👋 Hoş geldiniz ${staff.name}!\n\n📋 Sizin görevleri görmek için /tasks yazın\n💼 Profili görmek için /profile yazın\n📸 Kanıt yüklemek için /upload yazın`;
    
    await opacus.logEvent('staff_bot_start', { staffId, role: (staff as any).role });
    return sendStaffMessage(staffId, reply);
  }

  // /tasks - Show assigned tasks
  if (text.startsWith('/tasks')) {
    const assignedTasks = taskQueue.filter(t => t.workerId === staffId && t.status !== 'completed');
    
    if (assignedTasks.length === 0) {
      await opacus.logEvent('staff_tasks', { staffId, count: 0 });
      return sendStaffMessage(staffId, '✅ Tüm görevler tamamlandı! İyi günler.');
    }

    const taskList = assignedTasks.slice(0, 5).map((task, i) => {
      const icon = task.type === 'cleaning' ? '🧹' : task.type === 'maintenance' ? '🔧' : '⚠️';
      const priorityEmoji = task.priority === 'urgent' ? '🔴' : task.priority === 'high' ? '🟠' : '🟡';
      return `${i + 1}. ${icon} ${task.title} (${priorityEmoji} ${task.priority})\n   Oda: ${task.roomId}, SLA: ${task.slaMinutes}dk`;
    }).join('\n');

    const reply = `📋 Sizin Görevleri (${assignedTasks.length} toplam):\n\n${taskList}\n\n/task_1 yazarak detay görebilirsiniz`;
    
    await opacus.logEvent('staff_tasks_list', { staffId, taskCount: assignedTasks.length });
    return sendStaffMessage(staffId, reply);
  }

  // /profile - Show staff profile
  if (text.startsWith('/profile')) {
    const staff = staffProfiles.get(staffId);
    if (!staff) {
      return sendStaffMessage(staffId, '❌ Profil bulunamadı');
    }

    const reply = `👤 Profil: ${staff.name}\n\n📊 İstatistikler:\n• Ünvan: ${staff.role}\n• Reputation: ${staff.reputation}/100\n• Tamamlanan: ${staff.completedTasks}\n• Güvenilirlik: ${staff.reliability}%\n• Ort. Süre: ${staff.avgCompletionTime}dk`;
    
    await opacus.logEvent('staff_profile_view', { staffId, reputation: staff.reputation });
    return sendStaffMessage(staffId, reply);
  }

  // /complete <taskId> - Mark task as complete with proof
  if (text.startsWith('/complete')) {
    const [, taskId] = text.split(' ');
    const task = taskQueue.find(t => t.taskId === taskId);

    if (!task) {
      return sendStaffMessage(staffId, '❌ Görev bulunamadı');
    }

    if (task.workerId !== staffId) {
      return sendStaffMessage(staffId, '❌ Bu görev size atanmamış');
    }

    task.status = 'completed';
    task.completedAt = new Date();

    // Simulate reputation update
    const staff = staffProfiles.get(staffId);
    if (staff) {
      staff.completedTasks++;
      staff.reputation = Math.min(100, staff.reputation + 2);
    }

    await opacus.logEvent('task_completed', { 
      taskId, 
      staffId, 
      completionTimeMinutes: Math.round((task.completedAt.getTime() - (task.assignedAt?.getTime() || 0)) / 60000)
    });

    return sendStaffMessage(staffId, `✅ Görev tamamlandı!\n📸 Kanıt fotoğrafı yüklemek için /upload yazın`);
  }

  // /emergency - Report emergency
  if (text.startsWith('/emergency')) {
    const reply = 'sos';
    const emergencyTask: Task = {
      taskId: `task_${Date.now()}`,
      workerId: staffId,
      hotelId: 'hotel-001',
      roomId: 'EMERGENCY',
      type: 'emergency',
      status: 'pending',
      title: 'Acil Durum Bildirimi',
      description: 'Personel tarafından acil durum raporu',
      priority: 'urgent',
      dueAt: new Date(),
      slaMinutes: 5,
      estimatedDuration: 10,
    };

    taskQueue.push(emergencyTask);
    await opacus.logEvent('emergency_reported', { staffId, taskId: emergencyTask.taskId });
    
    return sendStaffMessage(staffId, '🚨 Acil durum bildirimi alındı! Yönetici sizi arayacak. Güvenli bir yerde kalın.');
  }

  // Fallback
  const fallback = 'Komutlar: /start, /tasks, /profile, /complete <taskId>, /emergency';
  await opacus.logEvent('staff_unknown_command', { staffId, text });
  return sendStaffMessage(staffId, fallback);
}

/**
 * TASK ASSIGNMENT AGENT
 * Opacus integrates to assign tasks based on:
 * - Staff availability
 * - H3-based proximity
 * - Reputation/reliability
 * - SLA tracking
 */
export function assignTaskToStaff(task: Task): { success: boolean; assignedTo?: string; error?: string } {
  // Find available staff with highest reliability
  let bestStaff: StaffProfile | null = null;
  let bestScore = -1;

  staffProfiles.forEach((staff: StaffProfile) => {
    if (staff.hotelId === task.hotelId) {
      const score = (staff.reliability * 0.6) + (staff.reputation * 0.3) + (1 / (staff.completedTasks + 1)) * 0.1;
      if (score > bestScore) {
        bestScore = score;
        bestStaff = staff;
      }
    }
  });

  if (!bestStaff) {
    return { success: false, error: 'No available staff' };
  }

  const assignedStaff: StaffProfile = bestStaff;
  
  task.workerId = assignedStaff.staffId;
  task.status = 'assigned';
  task.assignedAt = new Date();
  taskQueue.push(task);

  // Notify staff via Telegram
  const reply = `📌 Yeni Görev Atandı!\n\n🏢 ${task.title}\n📍 Oda: ${task.roomId}\n⏱️ SLA: ${task.slaMinutes} dakika\n🎯 Öncelik: ${task.priority}`;
  sendStaffMessage(assignedStaff.staffId, reply);

  return { success: true, assignedTo: assignedStaff.staffId };
}

export function getTaskStatus(taskId: string) {
  return taskQueue.find(t => t.taskId === taskId) || null;
}

export function getAllTasks(filter?: Partial<Task>) {
  if (!filter) return taskQueue;
  return taskQueue.filter((task) => {
    for (const [key, value] of Object.entries(filter)) {
      if ((task as any)[key] !== value) return false;
    }
    return true;
  });
}

export function getStaffProfile(staffId: string) {
  return staffProfiles.get(staffId) || null;
}
