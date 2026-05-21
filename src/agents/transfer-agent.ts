import { OpacusClient } from '../opacus-client';
import * as h3 from 'h3-js';

export interface TransferRequest {
  guestId: string;
  hotelId: string;
  fromLocation: { lat: number; lng: number };
  toLocation: { lat: number; lng: number };
  pax: number;
  transferType: 'airport' | 'tour' | 'activity' | 'custom';
}

export interface Transfer {
  transferId: string;
  guestId: string;
  fromLocation: string;
  toLocation: string;
  distance: number;
  estimatedTime: number; // minutes
  price: number;
  vehicle: string;
  driver?: string;
  status: 'pending' | 'assigned' | 'arrived' | 'in_transit' | 'completed';
}

export class TransferAgent {
  private opacus: OpacusClient;
  private transfers: Map<string, Transfer> = new Map();

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async bookTransfer(req: TransferRequest): Promise<Transfer> {
    try {
      // Calculate H3 indices for routing
      const fromH3 = h3.latLngToCell(req.fromLocation.lat, req.fromLocation.lng, 9);
      const toH3 = h3.latLngToCell(req.toLocation.lat, req.toLocation.lng, 9);

      // Calculate distance (mock haversine)
      const distance = this.calculateDistance(
        req.fromLocation.lat,
        req.fromLocation.lng,
        req.toLocation.lat,
        req.toLocation.lng
      );

      // Calculate price
      const basePrice = 25;
      const pricePerKm = 3;
      const price = Math.round(basePrice + distance * pricePerKm);

      // Estimate time
      const estimatedTime = Math.round(distance / 1.2 + 5); // ~1.2 km/min average + pickup time

      const transferId = 'TRF-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6);

      const transfer: Transfer = {
        transferId,
        guestId: req.guestId,
        fromLocation: `${req.fromLocation.lat}, ${req.fromLocation.lng}`,
        toLocation: `${req.toLocation.lat}, ${req.toLocation.lng}`,
        distance,
        estimatedTime,
        price,
        vehicle: this.selectVehicle(req.pax),
        status: 'pending'
      };

      this.transfers.set(transferId, transfer);

      await this.opacus.logEvent('transfer.booked', {
        transferId,
        guestId: req.guestId,
        hotelId: req.hotelId,
        distance,
        price,
        transferType: req.transferType
      });

      return transfer;
    } catch (error) {
      console.error('[TransferAgent] Error:', error);
      throw error;
    }
  }

  private calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private selectVehicle(pax: number): string {
    if (pax <= 4) return 'Sedan';
    if (pax <= 6) return 'SUV';
    return 'Minibus';
  }

  async assignDriver(transferId: string, driverId: string): Promise<Transfer | null> {
    const transfer = this.transfers.get(transferId);
    if (!transfer) return null;

    transfer.driver = driverId;
    transfer.status = 'assigned';
    this.transfers.set(transferId, transfer);

    await this.opacus.logEvent('transfer.driver_assigned', {
      transferId,
      driverId
    });

    return transfer;
  }

  async updateTransferStatus(transferId: string, status: Transfer['status']): Promise<Transfer | null> {
    const transfer = this.transfers.get(transferId);
    if (!transfer) return null;

    transfer.status = status;
    this.transfers.set(transferId, transfer);

    await this.opacus.logEvent('transfer.status_updated', {
      transferId,
      status
    });

    return transfer;
  }

  async getTransferStatus(transferId: string): Promise<Transfer | null> {
    return this.transfers.get(transferId) || null;
  }
}
