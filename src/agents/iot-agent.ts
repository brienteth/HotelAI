import { OpacusClient } from '../opacus-client';

export interface IoTControlRequest {
  roomId: string;
  hotelId: string;
  deviceType: 'climate' | 'light' | 'lock' | 'minibar' | 'dnd';
  action: string;
  value?: any;
  guestId: string;
}

export interface IoTStatus {
  roomId: string;
  devices: {
    climate: { temp: number; humidity: number; mode: 'cool' | 'heat' | 'auto' };
    light: { on: boolean; brightness: number };
    lock: { locked: boolean; accessLevel: string };
    minibar: { open: boolean; lastAccess: string };
    dnd: { active: boolean; since: string };
  };
  lastUpdate: string;
}

export class IoTAgent {
  private opacus: OpacusClient;
  private roomStates: Map<string, IoTStatus> = new Map();

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
    this.initializeSampleRooms();
  }

  private initializeSampleRooms() {
    // Sample in-memory state for rooms
    const sampleRooms = ['room-307', 'room-308', 'room-310'];
    sampleRooms.forEach(roomId => {
      this.roomStates.set(roomId, {
        roomId,
        devices: {
          climate: { temp: 22, humidity: 55, mode: 'auto' },
          light: { on: false, brightness: 0 },
          lock: { locked: true, accessLevel: 'guest' },
          minibar: { open: false, lastAccess: new Date().toISOString() },
          dnd: { active: false, since: '' }
        },
        lastUpdate: new Date().toISOString()
      });
    });
  }

  async controlDevice(req: IoTControlRequest): Promise<{ success: boolean; message: string; status?: IoTStatus }> {
    const roomId = req.roomId || 'room-307';
    let state = this.roomStates.get(roomId);
    
    if (!state) {
      state = {
        roomId,
        devices: {
          climate: { temp: 22, humidity: 55, mode: 'auto' },
          light: { on: false, brightness: 0 },
          lock: { locked: true, accessLevel: 'guest' },
          minibar: { open: false, lastAccess: new Date().toISOString() },
          dnd: { active: false, since: '' }
        },
        lastUpdate: new Date().toISOString()
      };
      this.roomStates.set(roomId, state);
    }

    try {
      // Log to Opacus telemetry
      await this.opacus.logEvent('iot.control', {
        roomId, deviceType: req.deviceType, action: req.action, guestId: req.guestId
      });

      // Handle device control
      switch (req.deviceType) {
        case 'climate':
          return this.handleClimate(state, req);
        case 'light':
          return this.handleLight(state, req);
        case 'lock':
          return this.handleLock(state, req);
        case 'minibar':
          return this.handleMinibar(state, req);
        case 'dnd':
          return this.handleDND(state, req);
        default:
          return { success: false, message: 'Bilinmeyen cihaz tipi' };
      }
    } catch (error) {
      console.error('[IoTAgent] Control error:', error);
      return { success: false, message: 'IoT kontrol hatası' };
    }
  }

  private handleClimate(state: IoTStatus, req: IoTControlRequest) {
    if (req.action === 'setTemp' && req.value !== undefined) {
      const temp = Math.max(16, Math.min(30, req.value));
      state.devices.climate.temp = temp;
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: `Klima sıcaklığı ${temp}°C olarak ayarlandı`, status: state };
    }
    return { success: false, message: 'Klima işlemi başarısız' };
  }

  private handleLight(state: IoTStatus, req: IoTControlRequest) {
    if (req.action === 'toggle') {
      state.devices.light.on = !state.devices.light.on;
      state.devices.light.brightness = state.devices.light.on ? 100 : 0;
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: `Işık ${state.devices.light.on ? 'açıldı' : 'kapatıldı'}`, status: state };
    }
    if (req.action === 'setBrightness' && req.value !== undefined) {
      state.devices.light.brightness = Math.max(0, Math.min(100, req.value));
      state.devices.light.on = state.devices.light.brightness > 0;
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: `Işık yoğunluğu ${state.devices.light.brightness}% ayarlandı`, status: state };
    }
    return { success: false, message: 'Işık işlemi başarısız' };
  }

  private handleLock(state: IoTStatus, req: IoTControlRequest) {
    if (req.action === 'unlock') {
      state.devices.lock.locked = false;
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: 'Oda kapısı açıldı', status: state };
    }
    if (req.action === 'lock') {
      state.devices.lock.locked = true;
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: 'Oda kapısı kilitlendi', status: state };
    }
    return { success: false, message: 'Kilit işlemi başarısız' };
  }

  private handleMinibar(state: IoTStatus, req: IoTControlRequest) {
    if (req.action === 'log-access') {
      state.devices.minibar.lastAccess = new Date().toISOString();
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: 'Mini bar erişimi kaydedildi', status: state };
    }
    return { success: false, message: 'Mini bar işlemi başarısız' };
  }

  private handleDND(state: IoTStatus, req: IoTControlRequest) {
    if (req.action === 'on') {
      state.devices.dnd.active = true;
      state.devices.dnd.since = new Date().toISOString();
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: 'Rahatsız Etme modu açılı', status: state };
    }
    if (req.action === 'off') {
      state.devices.dnd.active = false;
      state.devices.dnd.since = '';
      state.lastUpdate = new Date().toISOString();
      this.roomStates.set(state.roomId, state);
      return { success: true, message: 'Rahatsız Etme modu kapatıldı', status: state };
    }
    return { success: false, message: 'DND işlemi başarısız' };
  }

  async getRoomStatus(roomId: string): Promise<IoTStatus | null> {
    return this.roomStates.get(roomId) || null;
  }

  async getAllRoomStatus(): Promise<IoTStatus[]> {
    return Array.from(this.roomStates.values());
  }
}
