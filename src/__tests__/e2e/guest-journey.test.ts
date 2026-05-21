import axios from 'axios';

const API_URL = process.env.API_URL || 'http://localhost:4000';

// Helper function to make API calls
const api = axios.create({
  baseURL: API_URL,
  validateStatus: () => true, // Don't throw on any status
});

describe('E2E: Complete Guest Journey', () => {
  const guestId = `e2e_guest_${Date.now()}`;
  const hotelId = 'hotel-001';
  let bookingId: string;
  let roomId: string;

  // Health check
  it('should verify API is accessible', async () => {
    const response = await api.get('/health');
    expect(response.status).toBeLessThan(500);
  });

  // Step 1: Guest makes reservation
  it('should create booking via API', async () => {
    const response = await api.post('/api/booking/reserve', {
      guestId,
      hotelId,
      guestName: 'E2E Test Guest',
      checkIn: '2026-05-20T15:00:00Z',
      checkOut: '2026-05-23T11:00:00Z',
      roomType: 'deluxe',
      guestCount: 2,
    });

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.booking.bookingId).toBeDefined();
    bookingId = response.data.booking.bookingId;
    roomId = `room-${response.data.booking.roomNumber}`;
  });

  // Step 2: IoT control for room setup
  it('should control room IoT devices', async () => {
    const response = await api.post('/api/iot/control', {
      roomId,
      hotelId,
      deviceType: 'climate',
      action: 'setTemp',
      value: 22,
      guestId,
    });

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.status.devices.climate.temp).toBe(22);
  });

  // Step 3: Get room status
  it('should retrieve room IoT status', async () => {
    const response = await api.get(`/api/iot/status/${roomId}`);

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.status).toHaveProperty('devices');
  });

  // Step 4: Concierge chat
  it('should chat with concierge AI', async () => {
    const response = await api.post('/api/concierge/chat', {
      guestId,
      hotelId,
      message: 'Restoran neresi?',
    });

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.response).toBeDefined();
  });

  // Step 5: Add loyalty points
  it('should add loyalty points', async () => {
    const response = await api.post('/api/loyalty/add-points', {
      guestId,
      points: 500,
      reason: 'booking_completion',
    });

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.profile.points).toBeGreaterThanOrEqual(500);
  });

  // Step 6: Get loyalty profile
  it('should retrieve loyalty profile', async () => {
    const response = await api.get(`/api/loyalty/profile/${guestId}`);

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.profile).toHaveProperty('tier');
    expect(response.data.offers).toBeDefined();
  });

  // Step 7: Transfer booking
  it('should book transfer/transportation', async () => {
    const response = await api.post('/api/transfer/book', {
      guestId,
      hotelId,
      fromLocation: { lat: 36.9, lng: 30.7 },
      toLocation: { lat: 36.92, lng: 30.75 },
      pax: 2,
      transferType: 'city_tour',
    });

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.transfer.transferId).toBeDefined();
  });

  // Step 8: Check maintenance tickets
  it('should create maintenance ticket', async () => {
    const response = await api.post('/api/maintenance/create-ticket', {
      roomId,
      hotelId,
      issueType: 'hvac',
      description: 'Klima sorunsuz çalışıyor',
    });

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.ticket.ticketId).toBeDefined();
  });

  // Step 9: Booking cancellation
  it('should cancel booking', async () => {
    const response = await api.post(`/api/booking/cancel/${bookingId}`);

    expect(response.status).toBe(200);
    expect(response.data.ok).toBe(true);
    expect(response.data.refund).toBeDefined();
  });

  // Performance check
  it('should respond to all requests within SLA', async () => {
    const startTime = Date.now();

    const endpoints = [
      { method: 'get', path: `/api/iot/status/${roomId}` },
      { method: 'post', path: '/api/concierge/chat', data: { guestId, hotelId, message: 'Test' } },
      { method: 'get', path: `/api/loyalty/profile/${guestId}` },
    ];

    for (const endpoint of endpoints) {
      const response = await api({
        method: endpoint.method,
        url: endpoint.path,
        data: (endpoint as any).data,
      });

      expect(response.status).toBeLessThan(500);
    }

    const duration = Date.now() - startTime;
    expect(duration).toBeLessThan(5000); // All requests in < 5s
  });
});
