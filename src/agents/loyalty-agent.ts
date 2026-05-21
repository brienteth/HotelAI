import { OpacusClient } from '../opacus-client';

export interface LoyaltyProfile {
  guestId: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  points: number;
  totalStays: number;
  totalSpent: number;
}

export interface PointsTransaction {
  transactionId: string;
  guestId: string;
  points: number;
  reason: 'booking' | 'activity' | 'dining' | 'redemption';
  timestamp: string;
}

export class LoyaltyAgent {
  private opacus: OpacusClient;
  private profiles: Map<string, LoyaltyProfile> = new Map();
  private transactions: PointsTransaction[] = [];

  constructor(opacus: OpacusClient) {
    this.opacus = opacus;
  }

  async addPoints(guestId: string, points: number, reason: string): Promise<LoyaltyProfile> {
    let profile = this.profiles.get(guestId);
    
    if (!profile) {
      profile = {
        guestId,
        tier: 'bronze',
        points: 0,
        totalStays: 0,
        totalSpent: 0
      };
    }

    profile.points += points;
    profile = this.recalculateTier(profile);

    const transaction: PointsTransaction = {
      transactionId: 'TRX-' + Date.now(),
      guestId,
      points,
      reason: reason as any,
      timestamp: new Date().toISOString()
    };

    this.transactions.push(transaction);
    this.profiles.set(guestId, profile);

    await this.opacus.logEvent('loyalty.points_added', {
      guestId,
      points,
      newBalance: profile.points,
      tier: profile.tier
    });

    return profile;
  }

  async redeemPoints(guestId: string, points: number): Promise<{ success: boolean; remainingPoints: number }> {
    const profile = this.profiles.get(guestId);
    
    if (!profile || profile.points < points) {
      return { success: false, remainingPoints: profile?.points || 0 };
    }

    profile.points -= points;
    this.profiles.set(guestId, profile);

    await this.opacus.logEvent('loyalty.points_redeemed', {
      guestId,
      pointsRedeemed: points,
      remainingPoints: profile.points
    });

    return { success: true, remainingPoints: profile.points };
  }

  private recalculateTier(profile: LoyaltyProfile): LoyaltyProfile {
    if (profile.totalStays >= 20 || profile.points >= 10000) {
      profile.tier = 'platinum';
    } else if (profile.totalStays >= 10 || profile.points >= 5000) {
      profile.tier = 'gold';
    } else if (profile.totalStays >= 5 || profile.points >= 2000) {
      profile.tier = 'silver';
    } else {
      profile.tier = 'bronze';
    }
    return profile;
  }

  async getProfile(guestId: string): Promise<LoyaltyProfile | null> {
    return this.profiles.get(guestId) || null;
  }

  async getSpecialOffers(guestId: string): Promise<string[]> {
    const profile = this.profiles.get(guestId);
    const offers = [];

    if (profile?.tier === 'platinum') {
      offers.push('VIP Lounge Access', 'Room Upgrade Guaranteed', '20% Discount on Activities');
    } else if (profile?.tier === 'gold') {
      offers.push('Late Checkout', '15% Dining Discount', 'Free Spa Upgrade');
    } else if (profile?.tier === 'silver') {
      offers.push('Welcome Drink', '10% Activity Discount');
    } else {
      offers.push('5% Next Booking Discount', 'Birthday Month Special Offer');
    }

    return offers;
  }
}
