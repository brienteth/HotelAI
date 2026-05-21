import { OpacusClient } from '../opacus-client';

export interface PricingRequest {
  roomType: string;
  checkIn: string;
  checkOut: string;
  hotelId: string;
  seasonalFactor?: number;
  occupancyRate?: number;
}

export interface DynamicPrice {
  basePrice: number;
  seasonalMultiplier: number;
  demandMultiplier: number;
  finalPrice: number;
  recommendation: string;
}

export class PricingAgent {
  private opacus: OpacusClient;
  private basePrices: Record<string, number> = {
    'standard': 150,
    'deluxe': 280,
    'suite': 450
  };

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async calculateDynamicPrice(req: PricingRequest): Promise<DynamicPrice> {
    try {
      const basePrice = this.basePrices[req.roomType] || 200;

      // Seasonal factor (1.5x in summer, 0.8x in winter)
      const season = this.detectSeason(req.checkIn);
      const seasonalMultiplier = season === 'summer' ? 1.5 : season === 'winter' ? 0.8 : 1.0;

      // Demand-based pricing
      const occupancyRate = req.occupancyRate || Math.random() * 0.8 + 0.2;
      const demandMultiplier = 0.8 + occupancyRate * 0.4; // 0.8-1.2x

      // Calculate final price
      const finalPrice = Math.round(basePrice * seasonalMultiplier * demandMultiplier);

      // Generate recommendation
      const recommendation = this.generateRecommendation(occupancyRate, seasonalMultiplier);

      const result: DynamicPrice = {
        basePrice,
        seasonalMultiplier,
        demandMultiplier,
        finalPrice,
        recommendation
      };

      await this.opacus.logEvent('pricing.calculated', {
        roomType: req.roomType,
        basePrice,
        finalPrice,
        occupancyRate,
        hotelId: req.hotelId
      });

      return result;
    } catch (error) {
      console.error('[PricingAgent] Error:', error);
      return {
        basePrice: 0,
        seasonalMultiplier: 1,
        demandMultiplier: 1,
        finalPrice: 0,
        recommendation: ''
      };
    }
  }

  private detectSeason(dateStr: string): 'summer' | 'winter' | 'spring' {
    const date = new Date(dateStr);
    const month = date.getMonth();
    if (month >= 5 && month <= 8) return 'summer';
    if (month >= 11 || month <= 2) return 'winter';
    return 'spring';
  }

  private generateRecommendation(occupancy: number, seasonalMult: number): string {
    if (occupancy > 0.7 && seasonalMult > 1.2) {
      return 'Yüksek talep. Erken kitap yaptırmayı düşün.';
    }
    if (occupancy < 0.3) {
      return 'Düşük doluluk. Son dakika indirim fırsatı.';
    }
    return 'Normal fiyatlandırma.';
  }

  async getPriceHistory(hotelId: string, roomType: string): Promise<any[]> {
    // Mock historical data
    return [
      { date: '2026-05-15', price: 250 },
      { date: '2026-05-16', price: 260 },
      { date: '2026-05-17', price: 280 }
    ];
  }
}
