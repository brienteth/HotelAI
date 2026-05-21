import { OpacusClient } from '../opacus-client';
import * as h3 from 'h3-js';

export interface BookingRequest {
  guestId: string;
  hotelId: string;
  checkIn: string;
  checkOut: string;
  roomType: string; // 'deluxe', 'standard', 'suite'
  numberOfGuests: number;
}

export interface BookingResult {
  success: boolean;
  bookingId: string;
  hotelId: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  pricePerNight: number;
  totalPrice: number;
  recommendations: string[];
}

export class BookingAgent {
  private opacus: OpacusClient;

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async processBooking(req: BookingRequest): Promise<BookingResult> {
    try {
      // Log booking intent
      await this.opacus.logEvent('booking.request', {
        guestId: req.guestId,
        hotelId: req.hotelId,
        roomType: req.roomType,
        guests: req.numberOfGuests
      });

      // Calculate H3 index for hotel (mock geolocation)
      const h3Index = h3.latLngToCell(36.9, 30.7, 9); // Antalya coords

      // Get price from pricing agent (mock)
      const basePrice = this.calculateBasePrice(req.roomType);
      const nights = this.calculateNights(req.checkIn, req.checkOut);
      const totalPrice = basePrice * nights;

      // Generate booking ID
      const bookingId = 'BK-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6);

      // Assign room
      const roomNumber = this.assignRoom(req.roomType);

      // Get recommendations (mock AI)
      const recommendations = this.getRecommendations(req);

      const result: BookingResult = {
        success: true,
        bookingId,
        hotelId: req.hotelId,
        roomNumber,
        checkIn: req.checkIn,
        checkOut: req.checkOut,
        pricePerNight: basePrice,
        totalPrice,
        recommendations
      };

      // Log successful booking
      await this.opacus.logEvent('booking.confirmed', {
        bookingId,
        hotelId: req.hotelId,
        totalPrice,
        guestId: req.guestId
      });

      return result;
    } catch (error) {
      console.error('[BookingAgent] Error:', error);
      return {
        success: false,
        bookingId: '',
        hotelId: req.hotelId,
        roomNumber: '',
        checkIn: req.checkIn,
        checkOut: req.checkOut,
        pricePerNight: 0,
        totalPrice: 0,
        recommendations: []
      };
    }
  }

  private calculateBasePrice(roomType: string): number {
    const prices: Record<string, number> = {
      'standard': 200,
      'deluxe': 350,
      'suite': 500
    };
    return prices[roomType] || 250;
  }

  private calculateNights(checkIn: string, checkOut: string): number {
    const in_date = new Date(checkIn);
    const out_date = new Date(checkOut);
    return Math.ceil((out_date.getTime() - in_date.getTime()) / (1000 * 60 * 60 * 24));
  }

  private assignRoom(roomType: string): string {
    const rooms: Record<string, string[]> = {
      'standard': ['101', '102', '103', '104', '105'],
      'deluxe': ['201', '202', '203', '204', '205'],
      'suite': ['301', '302', '303']
    };
    const available = rooms[roomType] || ['101'];
    return available[Math.floor(Math.random() * available.length)];
  }

  private getRecommendations(req: BookingRequest): string[] {
    return [
      `${req.numberOfGuests} kişi için Deluxe Sea View önerilir`,
      'Erken check-in avantajı: +100₺ indirim',
      'Spa paketi + öğle yemeği: özel fiyat'
    ];
  }

  async cancelBooking(bookingId: string): Promise<{ success: boolean; refund: number }> {
    await this.opacus.logEvent('booking.cancelled', { bookingId });
    return { success: true, refund: 500 }; // Mock refund
  }
}
