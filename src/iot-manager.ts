/**
 * IoT Device Management for OtelAI
 * Integrates smart locks, lights, AC, sensors, etc.
 */

import { v4 as uuidv4 } from 'uuid';

export type DeviceType = 'smart_lock' | 'light' | 'ac' | 'tv' | 'minibar' | 'occupancy_sensor';
export type DeviceCommand = 'on' | 'off' | 'unlock' | 'lock' | 'set_temperature' | 'get_status';

export interface IoTDevice {
  id: string;
  roomId: string;
  type: DeviceType;
  name: string;
  status: 'online' | 'offline' | 'error';
  battery?: number;
  lastSync: string;
  config?: Record<string, any>;
}

export interface DeviceAction {
  id: string;
  deviceId: string;
  command: DeviceCommand;
  params?: Record<string, any>;
  timestamp: string;
  status: 'pending' | 'executed' | 'failed';
  result?: any;
}

const devices: Map<string, IoTDevice> = new Map();
const actions: Map<string, DeviceAction> = new Map();

export function registerDevice(roomId: string, type: DeviceType, name: string): IoTDevice {
  const device: IoTDevice = {
    id: uuidv4(),
    roomId,
    type,
    name,
    status: 'online',
    lastSync: new Date().toISOString(),
  };
  devices.set(device.id, device);
  return device;
}

export function getDevicesForRoom(roomId: string): IoTDevice[] {
  return Array.from(devices.values()).filter((d) => d.roomId === roomId);
}

export function sendCommand(deviceId: string, command: DeviceCommand, params?: Record<string, any>): DeviceAction {
  const device = devices.get(deviceId);
  if (!device) {
    throw new Error(`Device ${deviceId} not found`);
  }

  const action: DeviceAction = {
    id: uuidv4(),
    deviceId,
    command,
    params,
    timestamp: new Date().toISOString(),
    status: 'pending',
  };

  actions.set(action.id, action);

  // Simulate command execution
  setTimeout(() => {
    action.status = 'executed';
    action.result = executeDeviceCommand(device, command, params);
    device.lastSync = new Date().toISOString();
  }, 500);

  return action;
}

function executeDeviceCommand(device: IoTDevice, command: DeviceCommand, params?: Record<string, any>): any {
  switch (device.type) {
    case 'smart_lock':
      return {
        type: 'smart_lock',
        state: command === 'unlock' ? 'unlocked' : command === 'lock' ? 'locked' : 'unknown',
        timestamp: new Date().toISOString(),
      };

    case 'light':
      return {
        type: 'light',
        state: command === 'on' ? 'on' : command === 'off' ? 'off' : 'unknown',
        brightness: params?.brightness || 100,
      };

    case 'ac':
      return {
        type: 'ac',
        state: command === 'on' ? 'on' : command === 'off' ? 'off' : 'unknown',
        temperature: params?.temperature || 22,
        mode: params?.mode || 'cool',
      };

    case 'tv':
      return {
        type: 'tv',
        state: command === 'on' ? 'on' : command === 'off' ? 'off' : 'unknown',
        channel: params?.channel || 1,
      };

    case 'minibar':
      return {
        type: 'minibar',
        state: command === 'unlock' ? 'unlocked' : command === 'lock' ? 'locked' : 'unknown',
        temperature: 4,
      };

    case 'occupancy_sensor':
      return {
        type: 'occupancy_sensor',
        occupied: true,
        motion_detected: true,
        temperature: 21.5,
      };

    default:
      return { error: 'unknown device type' };
  }
}

export function getRoomControlsSummary(roomId: string): Record<string, any> {
  const roomDevices = getDevicesForRoom(roomId);
  const summary: Record<string, any> = {
    lights: {},
    climate: {},
    security: {},
    entertainment: {},
  };

  roomDevices.forEach((device) => {
    switch (device.type) {
      case 'light':
        summary.lights[device.name] = { id: device.id, status: device.status };
        break;
      case 'ac':
        summary.climate[device.name] = { id: device.id, status: device.status };
        break;
      case 'smart_lock':
        summary.security[device.name] = { id: device.id, status: device.status };
        break;
      case 'tv':
      case 'minibar':
        summary.entertainment[device.name] = { id: device.id, status: device.status };
        break;
    }
  });

  return summary;
}

export function formatRoomControlsForTelegram(roomId: string): string {
  const summary = getRoomControlsSummary(roomId);
  const lines: string[] = ['🏠 Oda Kontrolleri\n'];

  if (Object.keys(summary.lights).length > 0) {
    lines.push('💡 Aydınlatma:');
    Object.entries(summary.lights).forEach(([name]) => {
      lines.push(`  • ${name}`);
    });
  }

  if (Object.keys(summary.climate).length > 0) {
    lines.push('\n🌡️ İklim:');
    Object.entries(summary.climate).forEach(([name]) => {
      lines.push(`  • ${name}`);
    });
  }

  if (Object.keys(summary.security).length > 0) {
    lines.push('\n🔐 Güvenlik:');
    Object.entries(summary.security).forEach(([name]) => {
      lines.push(`  • ${name}`);
    });
  }

  return lines.join('\n');
}
