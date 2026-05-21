import { BookingAgent } from '../../agents/booking-agent';
import { RoomPreparationAgent } from '../../agents/room-prep-agent';
import { LoyaltyAgent } from '../../agents/loyalty-agent';
import { OpacusClient } from '../../opacus-client';

jest.mock('../../opacus-client');

describe('Integration: Booking → Room Prep → Check-in Flow', () => {
  let bookingAgent: BookingAgent;
  let roomPrepAgent: RoomPreparationAgent;
  let loyaltyAgent: LoyaltyAgent;
  let mockOpacus: jest.Mocked<OpacusClient>;

  beforeEach(() => {
    mockOpacus = new OpacusClient() as jest.Mocked<OpacusClient>;
    mockOpacus.logEvent = jest.fn().mockResolvedValue({});
    mockOpacus.executeComputeTask = jest
      .fn()
      .mockResolvedValue({ ok: true, result: 'success' });

    bookingAgent = new BookingAgent(mockOpacus);
    roomPrepAgent = new RoomPreparationAgent(mockOpacus);
    loyaltyAgent = new LoyaltyAgent(mockOpacus);
  });

  it('should complete full booking and room prep workflow', async () => {
    // Step 1: Create booking
    const booking = await bookingAgent.processBooking({
      guestId: 'integration_guest',
      hotelId: 'hotel-001',
      guestName: 'Integration Test User',
      checkIn: '2026-05-20T15:00:00Z',
      checkOut: '2026-05-22T11:00:00Z',
      roomType: 'deluxe',
      guestCount: 2,
    });

    expect(booking.success).toBe(true);
    const roomId = `room-${booking.roomNumber}`;

    // Step 2: Add loyalty points for booking
    const loyaltyProfile = await loyaltyAgent.addPoints(
      'integration_guest',
      booking.totalPrice / 10,
      'booking_completion'
    );

    expect(loyaltyProfile.points).toBeGreaterThan(0);

    // Step 3: Plan room preparation
    const prepTasks = await roomPrepAgent.planRoomPrep({
      roomId,
      hotelId: 'hotel-001',
      guestProfile: {
        name: 'Integration Test User',
        preferences: ['business', 'spa'],
        previousStays: 0,
        loyaltyTier: loyaltyProfile.tier,
      },
    });

    expect(prepTasks).toBeInstanceOf(Array);
    expect(prepTasks.length).toBeGreaterThan(0);

    // Step 4: Mark tasks as completed
    for (const task of prepTasks.slice(0, 2)) {
      const completed = await roomPrepAgent.completeTask(task.taskId, roomId);
      expect(completed).toBe(true);
    }

    // Step 5: Verify room prep status
    const prepStatus = await roomPrepAgent.getRoomPrepStatus(roomId);
    expect(prepStatus.completionRatio).toBeGreaterThan(0);
  });

  it('should handle booking cancellation and loyalty reversal', async () => {
    // Create booking
    const booking = await bookingAgent.processBooking({
      guestId: 'cancellation_guest',
      hotelId: 'hotel-001',
      guestName: 'Cancellation Test',
      checkIn: '2026-05-20T15:00:00Z',
      checkOut: '2026-05-23T11:00:00Z',
      roomType: 'suite',
      guestCount: 3,
    });

    // Add loyalty points
    await loyaltyAgent.addPoints('cancellation_guest', 500, 'booking');
    const beforeCancel = await loyaltyAgent.getProfile('cancellation_guest');
    expect(beforeCancel.points).toBe(500);

    // Cancel booking
    const refund = await bookingAgent.cancelBooking(booking.bookingId);
    expect(refund.refundAmount).toBeGreaterThan(0);

    // Note: In production, loyalty points reversal would also occur
    // For now, we verify the refund was processed
  });

  it('should handle concurrent bookings', async () => {
    const bookingPromises = Array(5)
      .fill(null)
      .map((_, idx) =>
        bookingAgent.processBooking({
          guestId: `concurrent_guest_${idx}`,
          hotelId: 'hotel-001',
          guestName: `Concurrent Guest ${idx}`,
          checkIn: '2026-05-20T15:00:00Z',
          checkOut: '2026-05-22T11:00:00Z',
          roomType: 'deluxe',
          guestCount: 1,
        })
      );

    const results = await Promise.all(bookingPromises);

    expect(results).toHaveLength(5);
    expect(results.every((r) => r.success)).toBe(true);

    // Verify each got unique room
    const rooms = new Set(results.map((r) => r.roomNumber));
    expect(rooms.size).toBe(5);
  });
});
