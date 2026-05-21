import { OpacusClient } from '../opacus-client';

export interface RoomPrepRequest {
  roomId: string;
  hotelId: string;
  guestProfile: {
    name: string;
    preferences: string[];
    previousStays: number;
    loyaltyTier: string;
  };
}

export interface PrepTask {
  taskId: string;
  roomId: string;
  action: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'completed';
  assignedTo?: string;
}

export class RoomPreparationAgent {
  private opacus: OpacusClient;
  private prepTasks: Map<string, PrepTask[]> = new Map();

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async planRoomPrep(req: RoomPrepRequest): Promise<PrepTask[]> {
    try {
      await this.opacus.logEvent('room_prep.plan', {
        roomId: req.roomId,
        guestName: req.guestProfile.name,
        loyaltyTier: req.guestProfile.loyaltyTier
      });

      const tasks: PrepTask[] = [];

      // Base tasks
      tasks.push({
        taskId: `prep-${Date.now()}-1`,
        roomId: req.roomId,
        action: 'Oda temizliği ve detaylı kontrol',
        priority: 'high',
        status: 'pending'
      });

      tasks.push({
        taskId: `prep-${Date.now()}-2`,
        roomId: req.roomId,
        action: 'İçecek ve mini bar hazırlama',
        priority: 'medium',
        status: 'pending'
      });

      // Personalized tasks based on profile
      const preferences = req.guestProfile.preferences || [];
      const prevStays = req.guestProfile.previousStays || 0;
      
      if (preferences.includes('spa')) {
        tasks.push({
          taskId: `prep-${Date.now()}-spa`,
          roomId: req.roomId,
          action: 'Spa havlusu ve aromaterapi hazırlama',
          priority: 'medium',
          status: 'pending'
        });
      }

      if (preferences.includes('business')) {
        tasks.push({
          taskId: `prep-${Date.now()}-biz`,
          roomId: req.roomId,
          action: 'Çalışma masası ve WiFi router hazırla',
          priority: 'high',
          status: 'pending'
        });
      }

      // VIP treatment for repeat guests
      if (prevStays > 2 || req.guestProfile.loyaltyTier === 'platinum') {
        tasks.push({
          taskId: `prep-${Date.now()}-vip`,
          roomId: req.roomId,
          action: 'VIP oda dekorasyonu ve hoş geldin hediyesi',
          priority: 'high',
          status: 'pending'
        });
      }

      this.prepTasks.set(req.roomId, tasks);

      // Log tasks created
      await this.opacus.logEvent('room_prep.tasks_created', {
        roomId: req.roomId,
        taskCount: tasks.length
      });

      return tasks;
    } catch (error) {
      console.error('[RoomPreparationAgent] Error:', error);
      return [];
    }
  }

  async completeTask(taskId: string, roomId: string): Promise<boolean> {
    const tasks = this.prepTasks.get(roomId) || [];
    const task = tasks.find(t => t.taskId === taskId);
    
    if (task) {
      task.status = 'completed';
      await this.opacus.logEvent('room_prep.task_completed', { taskId, roomId });
      return true;
    }
    return false;
  }

  async getRoomPrepStatus(roomId: string): Promise<{ completed: number; total: number; tasks: PrepTask[] }> {
    const tasks = this.prepTasks.get(roomId) || [];
    const completed = tasks.filter(t => t.status === 'completed').length;
    return { completed, total: tasks.length, tasks };
  }
}
