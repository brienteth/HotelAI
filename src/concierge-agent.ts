/**
 * CONCIERGE AGENT
 * 
 * AI-powered assistant for guest requests:
 * - Spa & wellness bookings
 * - Restaurant reservations
 * - Activity scheduling
 * - Transportation (airport transfer, local tours)
 * - Room service
 * - Special occasions
 * - Preference learning & prediction
 */

import { OpacusClient } from './opacus-client';

export interface ConciergeRequest {
  requestId: string;
  guestId: string;
  hotelId: string;
  type: 'spa' | 'dining' | 'activity' | 'transport' | 'roomservice' | 'special';
  content: string;
  requestedAt: Date;
  preferredTime?: Date;
  budget?: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export interface ConciergeResponse {
  requestId: string;
  recommendations: string[];
  suggestedPrice: number;
  availableSlots: Date[];
  confirmationUrl?: string;
}

// AI CONCIERGE LOGIC
export class ConciergeAgent {
  private opacus: OpacusClient;
  private hotels: Array<any>;

  constructor(opacus: OpacusClient, hotels: Array<any> = []) {
    this.opacus = opacus;
    this.hotels = hotels;
  }

  async processRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    await this.opacus.logEvent('concierge_request', {
      guestId: request.guestId,
      type: request.type,
      content: request.content.substring(0, 100),
    });

    // Try to leverage 0G compute for richer, personalized recommendations
    try {
      const hotel = this.hotels.find(h => h.id === request.hotelId) || { name: request.hotelId };
      const prompt = `You are OtelAI concierge assistant for hotel ${hotel.name}.` +
        ` Guest request: ${request.content}. Provide up to 3 concise recommendations and suggested price in Turkish.`;

      // Prefer OpacusPay / 0G paid compute when configured
      const usePaid = !!process.env.USE_OPACUSPAY || !!process.env.OPACUS_PAY_KEY;
      const compute = usePaid
        ? await this.opacus.executePaidComputeTask({
            type: 'concierge_reasoning',
            prompt,
            model: 'gpt-4-turbo',
            temperature: 0.7,
            maxTokens: 200,
          }, process.env.OPACUS_PAY_BUDGET_USDC || '0.05')
        : await this.opacus.executeComputeTask({
            type: 'concierge_reasoning',
            prompt,
            model: 'gpt-4-turbo',
            temperature: 0.7,
            maxTokens: 200,
          });

      // If 0G compute returns real result (not stub), use it
      const text = compute?.result;
      if (text && typeof text === 'string' && text.trim().length > 0 && !compute.stub) {
        // If compute returns JSON-like string, try parse
        try {
          const parsed = JSON.parse(text);
          if (parsed && parsed.recommendations) {
            return {
              requestId: request.requestId,
              recommendations: parsed.recommendations,
              suggestedPrice: parsed.suggestedPrice || 0,
              availableSlots: parsed.availableSlots ? parsed.availableSlots.map((s:string)=>new Date(s)) : [],
            };
          }
        } catch (e) {
          // Not JSON - fallback to plain text if not stub
          if (!compute?.stub) {
            return {
              requestId: request.requestId,
              recommendations: [text],
              suggestedPrice: 0,
              availableSlots: [],
            };
          }
        }
      }
    } catch (err) {
      const em = (err as any)?.message || err;
      console.warn('[ConciergeAgent] 0G compute failed, falling back to local handlers', em);
    }

    // Route to appropriate handler
    switch (request.type) {
      case 'spa':
        return this.handleSpaRequest(request);
      case 'dining':
        return this.handleDiningRequest(request);
      case 'activity':
        return this.handleActivityRequest(request);
      case 'transport':
        return this.handleTransportRequest(request);
      case 'roomservice':
        return this.handleRoomServiceRequest(request);
      case 'special':
        return this.handleSpecialRequest(request);
      default:
        return this.handleGenericRequest(request);
    }
  }

  private async handleSpaRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    const recommendations = [
      '💆 Premium Massage - 60 dakika masaj + ılık yağ terapisi',
      '🧖 Facial & Spa - Organik ürünlerle yüz temizliği & peeling',
      '🧘 Yoga & Wellness - Sabah yoga dersi + meditasyon',
    ];

    const availableSlots = [
      new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
      new Date(Date.now() + 4 * 60 * 60 * 1000), // 4 hours from now
      new Date(Date.now() + 24 * 60 * 60 * 1000), // tomorrow
    ];

    await this.opacus.logEvent('spa_available_slots', {
      guestId: request.guestId,
      slots: availableSlots.length,
    });

    return {
      requestId: request.requestId,
      recommendations,
      suggestedPrice: 120,
      availableSlots,
    };
  }

  private async handleDiningRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    const recommendations = [
      '🍽️ Beachfront Restaurant - Deniz manzaralı özel akşam yemeği',
      '🍜 Fusion Kitchen - Asya & akdeniz mutfağı karışımı',
      '🏖️ Beach Bar Dinner - İnformal, ayakkabısız yemek keyfi',
    ];

    const availableSlots = [
      new Date(Date.now() + 6 * 60 * 60 * 1000), // evening
      new Date(Date.now() + 30 * 60 * 60 * 1000), // tomorrow evening
    ];

    await this.opacus.logEvent('dining_recommendations', {
      guestId: request.guestId,
      restaurants: recommendations.length,
    });

    return {
      requestId: request.requestId,
      recommendations,
      suggestedPrice: 85,
      availableSlots,
    };
  }

  private async handleActivityRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    const recommendations = [
      '🏄 Surf Dersi - 2 saatlik öğretmen eşliğinde dalga sürme',
      '🤿 Snorkeling Turu - Renkli mercan resiflerini keşfet',
      '🏞️ Dağ Trekking - Doğa yürüyüşü + piknik öğle yemeği',
      '🚁 Helikopter Turu - Sahil ve ormanların hava görünümü',
    ];

    const availableSlots = [
      new Date(Date.now() + 24 * 60 * 60 * 1000),
      new Date(Date.now() + 48 * 60 * 60 * 1000),
    ];

    return {
      requestId: request.requestId,
      recommendations,
      suggestedPrice: 150,
      availableSlots,
    };
  }

  private async handleTransportRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    const recommendations = [
      '🚗 Standart Sedan - Konforlu, uygun fiyat',
      '🚙 SUV - Geniş, aile için ideal',
      '🚐 Minibus - Grup transfers, turizm',
    ];

    const availableSlots = [
      new Date(Date.now() + 1 * 60 * 60 * 1000),
      new Date(Date.now() + 2 * 60 * 60 * 1000),
    ];

    await this.opacus.logEvent('transport_requested', {
      guestId: request.guestId,
    });

    return {
      requestId: request.requestId,
      recommendations,
      suggestedPrice: 45,
      availableSlots,
    };
  }

  private async handleRoomServiceRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    const recommendations = [
      '🍷 Mini Bar Yenileme - İçecek & aperitifler',
      '🧴 Bath Amenities - Sabun, şampuan, vücut losyonu',
      '🛏️ Yatak Seti - Ekstra yastık, battaniye',
      '🧻 Temizlik Malzemeleri - Havlu, kağıt havlu vb.',
      '☕ Kahve Seti - Premium kahve & çay seçimi',
    ];

    return {
      requestId: request.requestId,
      recommendations,
      suggestedPrice: 20,
      availableSlots: [new Date()], // Immediate
    };
  }

  private async handleSpecialRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    const isAnniversary = request.content.toLowerCase().includes('yıldönümü') || 
                         request.content.toLowerCase().includes('anniversary');
    const isBirthday = request.content.toLowerCase().includes('doğum') || 
                       request.content.toLowerCase().includes('birthday');

    let recommendations = [
      '🎂 Özel Pasta - Pastry şefinin imzalı tasarım',
      '🎇 Oda Dekorasyonu - Şamdan, çiçek, düzenleme',
      '🍾 Şampanya & Çikolata - Premium seçim',
    ];

    if (isAnniversary) {
      recommendations.unshift('💑 Romantik Dinner Paket - Özel menü + müzik');
    }
    if (isBirthday) {
      recommendations.unshift('🎉 Doğum Günü Sürprizi - Dekorasyon + pasta + şarkı');
    }

    await this.opacus.logEvent('special_occasion', {
      guestId: request.guestId,
      occasion: isAnniversary ? 'anniversary' : isBirthday ? 'birthday' : 'other',
    });

    return {
      requestId: request.requestId,
      recommendations,
      suggestedPrice: 200,
      availableSlots: [new Date(Date.now() + 6 * 60 * 60 * 1000)],
    };
  }

  private async handleGenericRequest(request: ConciergeRequest): Promise<ConciergeResponse> {
    // Fallback response
    return {
      requestId: request.requestId,
      recommendations: [
        '📞 Resepsiyon ile iletişime geçin',
        '💬 Daha spesifik bilgi sağlayın',
        '🎯 Kategori seçin: spa, dining, activity, transport',
      ],
      suggestedPrice: 0,
      availableSlots: [new Date()],
    };
  }
}

/**
 * GUEST PREFERENCE LEARNING
 * 
 * Every interaction teaches the AI about guest preferences:
 * - Food preferences (cuisine type, dietary restrictions)
 * - Activity interests (adventure, culture, relaxation)
 * - Service frequency (how often they request services)
 * - Budget range
 * - Time preferences
 * - Language
 */
export interface GuestPreferences {
  guestId: string;
  hotelId: string;
  cuisinePreferences: string[]; // asian, mediterranean, vegetarian, etc.
  activityPreferences: string[]; // adventure, culture, relaxation, nightlife
  budgetRange: { min: number; max: number };
  serviceFrequency: 'high' | 'medium' | 'low';
  language: string;
  specialNeeds?: string[];
  lastUpdated: Date;
}

export function learnFromInteraction(
  preferences: GuestPreferences,
  interaction: ConciergeRequest,
  response: ConciergeResponse,
) {
  // Update preferences based on request
  if (interaction.type === 'dining') {
    // Extract cuisine preference from selected recommendation
  }
  if (interaction.type === 'activity') {
    // Learn about activity interests
  }
  if (interaction.budget) {
    preferences.budgetRange.max = Math.max(preferences.budgetRange.max, interaction.budget);
  }

  preferences.lastUpdated = new Date();
}

/**
 * PREDICTIVE CONCIERGE
 * 
 * 0G Compute would do this reasoning:
 * "Guest is on day 2, usually books spa around 3pm, likes healthy food"
 * → Proactively suggest: "Spa session at 3pm + organic lunch?"
 */
export function predictNextRequest(preferences: GuestPreferences): Partial<ConciergeRequest> {
  // AI learns patterns
  const predictions: Partial<ConciergeRequest> = {
    type: preferences.activityPreferences.includes('relaxation') ? 'spa' : 'activity',
  };

  if (preferences.serviceFrequency === 'high') {
    // Frequently requesting guest - make more proactive suggestions
  }

  return predictions;
}
