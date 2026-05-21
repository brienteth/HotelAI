import { LoyaltyAgent } from '../../agents/loyalty-agent';
import { OpacusClient } from '../../opacus-client';

jest.mock('../../opacus-client');

describe('LoyaltyAgent', () => {
  let loyaltyAgent: LoyaltyAgent;
  let mockOpacus: jest.Mocked<OpacusClient>;

  beforeEach(() => {
    mockOpacus = new OpacusClient() as jest.Mocked<OpacusClient>;
    mockOpacus.logEvent = jest.fn().mockResolvedValue({});

    loyaltyAgent = new LoyaltyAgent(mockOpacus);
  });

  describe('addPoints', () => {
    it('should create new profile and add points', async () => {
      const profile = await loyaltyAgent.addPoints(
        'guest_new',
        500,
        'booking_completion'
      );

      expect(profile.guestId).toBe('guest_new');
      expect(profile.points).toBe(500);
      expect(profile.tier).toBe('bronze');
    });

    it('should upgrade tier at 2000 points', async () => {
      const profile1 = await loyaltyAgent.addPoints('guest_tier_test', 1500, 'test');
      expect(profile1.tier).toBe('bronze');

      const profile2 = await loyaltyAgent.addPoints('guest_tier_test', 600, 'test');
      expect(profile2.tier).toBe('silver');
      expect(profile2.points).toBe(2100);
    });

    it('should track transaction history', async () => {
      await loyaltyAgent.addPoints('guest_history', 100, 'booking');
      const profile = await loyaltyAgent.getProfile('guest_history');

      expect(profile.transactions).toBeDefined();
      expect(profile.transactions.length).toBeGreaterThan(0);
    });
  });

  describe('redeemPoints', () => {
    it('should redeem points successfully', async () => {
      await loyaltyAgent.addPoints('guest_redeem', 1000, 'test');
      const result = await loyaltyAgent.redeemPoints('guest_redeem', 300);

      expect(result.success).toBe(true);
      expect(result.remainingPoints).toBe(700);
    });

    it('should reject redemption with insufficient points', async () => {
      await loyaltyAgent.addPoints('guest_insufficient', 100, 'test');
      const result = await loyaltyAgent.redeemPoints('guest_insufficient', 500);

      expect(result.success).toBe(false);
    });
  });

  describe('getSpecialOffers', () => {
    it('should return different offers by tier', async () => {
      const bronzeProfile = await loyaltyAgent.addPoints('guest_bronze', 100, 'test');
      const bronzeOffers = await loyaltyAgent.getSpecialOffers('guest_bronze');

      expect(bronzeOffers).toBeInstanceOf(Array);
      expect(bronzeOffers.length).toBeGreaterThan(0);
      expect(bronzeOffers[0]).toContain('5%'); // Bronze should have 5% offer
    });

    it('should provide premium offers for higher tiers', async () => {
      // Simulate platinum member
      await loyaltyAgent.addPoints('guest_platinum', 10500, 'test');
      const offers = await loyaltyAgent.getSpecialOffers('guest_platinum');

      expect(offers.some((o: string) => o.includes('20%'))).toBe(true);
    });
  });

  describe('getProfile', () => {
    it('should return complete loyalty profile', async () => {
      await loyaltyAgent.addPoints('guest_profile', 750, 'test');
      const profile = await loyaltyAgent.getProfile('guest_profile');

      expect(profile).toHaveProperty('guestId');
      expect(profile).toHaveProperty('tier');
      expect(profile).toHaveProperty('points');
      expect(profile).toHaveProperty('totalStays');
      expect(profile).toHaveProperty('totalSpent');
    });
  });
});
