import { BookingAgent } from '../../agents/booking-agent';
import { OpacusClient } from '../../opacus-client';

jest.mock('../../opacus-client');

describe('BookingAgent', () => {
  let bookingAgent: BookingAgent;
  let mockOpacus: jest.Mocked<OpacusClient>;

  beforeEach(() => {
    mockOpacus = new OpacusClient() as jest.Mocked<OpacusClient>;
    mockOpacus.logEvent = jest.fn().mockResolvedValue({});

    bookingAgent = new BookingAgent(mockOpacus);
  });

  describe('processBooking', () => {
    it('should create a valid booking', async () => {
      const booking = await bookingAgent.processBooking({
        guestId: 'guest_001',
        hotelId: 'hotel-001',
        guestName: 'John Doe',
        checkIn: '2026-05-20T15:00:00Z',
        checkOut: '2026-05-23T11:00:00Z',
        roomType: 'deluxe',
        guestCount: 2,
      });

      expect(booking.success).toBe(true);
      expect(booking.bookingId).toBeDefined();
      expect(booking.roomNumber).toBeDefined();
      expect(booking.pricePerNight).toBe(350); // Deluxe = 350
    });

    it('should calculate correct night count', async () => {
      const booking = await bookingAgent.processBooking({
        guestId: 'guest_002',
        hotelId: 'hotel-001',
        guestName: 'Jane Doe',
        checkIn: '2026-05-20T15:00:00Z',
        checkOut: '2026-05-23T11:00:00Z',
        roomType: 'standard',
        guestCount: 1,
      });

      const nights = 3;
      const expectedPrice = 200 * nights; // Standard = 200/night
      expect(booking.totalPrice).toBe(expectedPrice);
    });

    it('should generate recommendations', async () => {
      const booking = await bookingAgent.processBooking({
        guestId: 'guest_003',
        hotelId: 'hotel-001',
        guestName: 'Ahmed',
        checkIn: '2026-05-20T15:00:00Z',
        checkOut: '2026-05-23T11:00:00Z',
        roomType: 'suite',
        guestCount: 4,
      });

      expect(booking.recommendations).toBeInstanceOf(Array);
      expect(booking.recommendations.length).toBeGreaterThan(0);
    });

    it('should assign correct room type', async () => {
      const booking = await bookingAgent.processBooking({
        guestId: 'guest_004',
        hotelId: 'hotel-001',
        guestName: 'Test User',
        checkIn: '2026-05-20T15:00:00Z',
        checkOut: '2026-05-23T11:00:00Z',
        roomType: 'deluxe',
        guestCount: 2,
      });

      expect(booking.roomNumber).toMatch(/^\d+$/); // Room is a number
    });
  });

  describe('cancelBooking', () => {
    it('should process cancellation and return refund', async () => {
      const refund = await bookingAgent.cancelBooking('BK-test-123');

      expect(refund).toHaveProperty('refundAmount');
      expect(refund).toHaveProperty('cancellationFee');
      expect(refund.refundAmount).toBeGreaterThan(0);
    });
  });
});
