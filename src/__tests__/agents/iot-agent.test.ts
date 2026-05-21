import { IoTAgent } from '../../agents/iot-agent';
import { OpacusClient } from '../../opacus-client';

// Mock OpacusClient
jest.mock('../../opacus-client');

describe('IoTAgent', () => {
  let iotAgent: IoTAgent;
  let mockOpacus: jest.Mocked<OpacusClient>;

  beforeEach(() => {
    mockOpacus = new OpacusClient() as jest.Mocked<OpacusClient>;
    mockOpacus.logEvent = jest.fn().mockResolvedValue({});
    mockOpacus.executeComputeTask = jest
      .fn()
      .mockResolvedValue({ ok: true, result: 'success' });

    iotAgent = new IoTAgent(mockOpacus);
  });

  describe('controlDevice', () => {
    it('should set temperature successfully', async () => {
      const response = await iotAgent.controlDevice({
        roomId: 'room-307',
        hotelId: 'hotel-001',
        deviceType: 'climate',
        action: 'setTemp',
        value: 24,
      } as any);

      expect(response.ok).toBe(true);
      expect(response.message).toContain('24°C');
      expect(mockOpacus.logEvent).toHaveBeenCalledWith('iot.climate.setTemp', expect.any(Object));
    });

    it('should clamp temperature to valid range', async () => {
      const response = await iotAgent.controlDevice({
        roomId: 'room-307',
        hotelId: 'hotel-001',
        deviceType: 'climate',
        action: 'setTemp',
        value: 50, // Out of range
      } as any);

      expect(response.status.devices.climate.temp).toBeLessThanOrEqual(30);
    });

    it('should toggle light successfully', async () => {
      const response = await iotAgent.controlDevice({
        roomId: 'room-307',
        hotelId: 'hotel-001',
        deviceType: 'light',
        action: 'toggle',
      } as any);

      expect(response.ok).toBe(true);
      expect(response.status.devices.light.on).toBe(true);
    });

    it('should activate DND mode', async () => {
      const response = await iotAgent.controlDevice({
        roomId: 'room-307',
        hotelId: 'hotel-001',
        deviceType: 'dnd',
        action: 'activate',
      } as any);

      expect(response.status.devices.dnd.active).toBe(true);
    });

    it('should return error for invalid device', async () => {
      const response = await iotAgent.controlDevice({
        roomId: 'room-307',
        hotelId: 'hotel-001',
        deviceType: 'invalid_device',
      } as any);

      expect(response.ok).toBe(false);
    });
  });

  describe('getRoomStatus', () => {
    it('should return current room status', async () => {
      const status = await iotAgent.getRoomStatus('room-307');

      expect(status).toHaveProperty('roomId', 'room-307');
      expect(status).toHaveProperty('devices');
      expect(status.devices).toHaveProperty('climate');
      expect(status.devices).toHaveProperty('light');
      expect(status.devices).toHaveProperty('lock');
    });
  });
});
