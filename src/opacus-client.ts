import axios, { AxiosInstance } from 'axios';
import { Opacus } from 'opacus-sdk';

export interface OpacusClientOptions {
  apiUrl?: string;
  apiKey?: string;
  dataToken?: string;
  payToken?: string;
  stub?: boolean;
}

export interface OpacusComputeResponse {
  ok: true;
  result: string;
  provider: string;
  jobId?: string;
  raw?: any;
  stub: boolean;
  source?: string;
}

function normalizeOpacusBaseUrl(url?: string) {
  let base = (url || process.env.OPACUS_API_URL || 'https://opacus.xyz/api').trim();
  base = base.replace(/\/+$|\s+$/, '');
  if (base.endsWith('/v1')) {
    base = base.slice(0, -3);
  }
  if (base.endsWith('/api/v1')) {
    base = base.slice(0, -3);
  }
  if (!base.endsWith('/api')) {
    if (base.endsWith('/api/')) {
      base = base.slice(0, -1);
    }
  }
  return base;
}

export class OpacusClient {
  private client: AxiosInstance;
  private apiUrl: string;
  private apiKey?: string;
  private dataToken?: string;
  private payToken?: string;
  private sdk?: Opacus;
  private stubMode: boolean;

  constructor(options: OpacusClientOptions) {
    this.apiUrl = normalizeOpacusBaseUrl(options.apiUrl);
    this.apiKey = options.apiKey || process.env.OPACUS_API_KEY;
    this.dataToken = options.dataToken || process.env.OPACUS_DATA_TOKEN;
    this.payToken = options.payToken || process.env.OPACUS_PAY_TOKEN;
    this.stubMode = options.stub === true || process.env.OPACUS_STUB === 'true';

    const token = this.dataToken || this.payToken || this.apiKey;
    if (token && !this.stubMode) {
      this.sdk = new Opacus({ apiKey: token, baseUrl: this.apiUrl });
    }

    this.client = axios.create({
      baseURL: this.apiUrl,
      timeout: 30000,
    });
  }

  private getAuthToken() {
    return this.dataToken || this.payToken || this.apiKey;
  }

  private getHeaders(extra: Record<string, string> = {}) {
    const token = this.getAuthToken();
    return {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      ...extra,
    };
  }

  private toTextOutput(output: unknown) {
    if (typeof output === 'string') return output;
    try {
      return JSON.stringify(output);
    } catch {
      return String(output);
    }
  }

  async executeComputeTask(task: {
    type: string;
    prompt: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<OpacusComputeResponse> {
    if (this.stubMode) {
      console.debug('[Opacus] stub mode enabled, returning fallback response for', task.type);
      return this._fallbackResponse(task.type || task.prompt);
    }

    if (this.sdk) {
      try {
        const result = await this.sdk.compute.run({
          prompt: task.prompt,
          model: task.model || 'gpt-4-turbo',
        });
        return {
          ok: true,
          result: this.toTextOutput(result.output),
          provider: result.provider,
          jobId: result.jobId,
          raw: result,
          stub: false,
        };
      } catch (error: any) {
        console.warn('[Opacus Compute] SDK compute.run failed:', error?.message || error);
      }
    }

    if (!this.getAuthToken()) {
      return this._fallbackResponse('Opacus API credentials not configured');
    }

    try {
      const authHeader = this.getAuthToken();
      const response = await this.client.post(
        '/v1/og-inference/request',
        {
          prompt: task.prompt,
          model: task.model || 'gpt-4-turbo',
          temperature: task.temperature ?? 0.7,
          maxTokens: task.maxTokens || 300,
          stream: false,
        },
        {
          headers: this.getHeaders(),
          timeout: 30000,
        }
      );

      return {
        ok: true,
        result: response.data.output || response.data.result,
        provider: response.data.provider || '0G Compute',
        raw: response.data,
        stub: false,
      };
    } catch (error: any) {
      console.warn('[Opacus 0G Compute] API call failed:', error?.message || error);
      return this._fallbackResponse(task.prompt);
    }
  }

  async executePaidComputeTask(task: {
    type: string;
    prompt: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }, maxCostUsdc: string = '0.01'): Promise<OpacusComputeResponse> {
    if (this.sdk) {
      try {
        const result = await this.sdk.compute.run({
          prompt: task.prompt,
          model: task.model || 'gpt-4-turbo',
        });
        return {
          ok: true,
          result: this.toTextOutput(result.output),
          provider: result.provider,
          jobId: result.jobId,
          raw: result,
          stub: false,
        };
      } catch (error: any) {
        console.warn('[Opacus Paid Compute] SDK compute.run failed:', error?.message || error);
      }
    }

    return this.executeComputeTask(task);
  }

  async getBalance() {
    if (!this.getAuthToken() || this.stubMode) {
      return { ok: true, stub: true, balance: 0, currency: 'USDC', message: 'Demo mode' };
    }

    try {
      const response = await this.client.get('/v1/kinetic/balance', {
        headers: this.getHeaders(),
        timeout: 10000,
      });
      return {
        ok: true,
        balance: response.data.balance ?? response.data.balanceUsdc ?? response.data.computeBalance?.balance ?? 0,
        currency: 'USDC',
        raw: response.data,
      };
    } catch (error: any) {
      console.warn('[OpacusPay] balance check failed:', error?.message || error);
      return { ok: false, stub: true, balance: 0, currency: 'USDC', error: error?.message || 'balance unavailable' };
    }
  }

  async getPaymentRails() {
    if (!this.sdk) {
      return { ok: false, message: 'SDK unavailable' };
    }

    try {
      return await this.sdk.getPaymentRails();
    } catch (error: any) {
      console.warn('[OpacusPay] getPaymentRails failed:', error?.message || error);
      return { ok: false, message: 'getPaymentRails failed', error: error?.message };
    }
  }

  async createPaymentIntent(amount: number, currency = 'TRY', guestId?: string, metadata?: Record<string, any>) {
    if (!this.getAuthToken() || this.stubMode) {
      return { ok: true, stub: true, paymentId: `pay_stub_${Date.now()}`, amount, currency };
    }

    try {
      const response = await this.client.post(
        '/v1/kinetic/api-payment',
        {
          amountUsdc: amount,
          currency,
          reference: guestId ? `hotel:${guestId}` : 'hotel-payment',
          provider: 'otelai',
          metadata: metadata || {},
        },
        {
          headers: this.getHeaders(),
          timeout: 15000,
        }
      );
      return response.data;
    } catch (error: any) {
      console.warn('[OpacusPay] createPaymentIntent failed:', error?.message || error);
      return { ok: false, error: error?.message || 'payment_intent_failed' };
    }
  }

  async recordHotelPayment(guestId: string, amountUsdc: number, reference: string, wallet?: string) {
    if (!this.getAuthToken()) {
      return { ok: true, stub: true, guestId, amountUsdc, reference };
    }

    try {
      const response = await this.client.post(
        '/v1/store/payments',
        {
          wallet: wallet || guestId,
          payment: {
            provider: 'otelai_hotel',
            amountUsdc,
            reference,
            status: 'charged',
            timestamp: Date.now(),
          },
        },
        {
          headers: this.getHeaders(),
          timeout: 15000,
        }
      );
      return response.data;
    } catch (error: any) {
      console.warn('[OpacusPay] recordHotelPayment failed:', error?.message || error);
      return { ok: false, error: error?.message || 'record_payment_failed' };
    }
  }

  async recordDeposit(amountUsdc: number, txHash: string) {
    if (!this.getAuthToken()) {
      return { ok: true, stub: true, amountUsdc, txHash, status: 'recorded' };
    }

    try {
      const response = await this.client.post(
        '/v1/kinetic/deposit',
        { amountUsdc, txHash },
        { headers: this.getHeaders(), timeout: 15000 }
      );
      return response.data;
    } catch (error: any) {
      console.warn('[OpacusPay] recordDeposit failed:', error?.message || error);
      return { ok: false, error: error?.message || 'deposit_failed' };
    }
  }

  async withdraw(amountUsdc: number, toAddress: string) {
    if (!this.getAuthToken()) {
      return { ok: true, stub: true, amountUsdc, toAddress, status: 'withdrawal_stub' };
    }

    try {
      const response = await this.client.post(
        '/v1/kinetic/withdraw',
        { amountUsdc, toAddress },
        { headers: this.getHeaders(), timeout: 15000 }
      );
      return response.data;
    } catch (error: any) {
      console.warn('[OpacusPay] withdraw failed:', error?.message || error);
      return { ok: false, error: error?.message || 'withdraw_failed' };
    }
  }

  async uploadToStorage(data: any, metadata?: any) {
    if (!this.sdk) {
      return { ok: true, stub: true, rootHash: `0x${Date.now().toString(16)}`, size: JSON.stringify(data).length, message: 'Demo storage' };
    }

    try {
      const result = await this.sdk.ogStorage.store({ data, metadata });
      return { ok: true, rootHash: result.rootHash, size: result.size, url: result.url };
    } catch (error: any) {
      console.warn('[Opacus Storage] SDK upload failed:', error?.message || error);
      return { ok: false, error: error?.message || 'storage_upload_failed' };
    }
  }

  async createIdentity(alias: string) {
    if (!this.sdk) {
      return { ok: true, stub: true, id: `did:otelai:${alias}`, alias, source: 'demo' };
    }

    try {
      const result = await this.sdk.bootstrap();
      return {
        ok: true,
        id: result.did,
        alias,
        tokens: result.token ? { agent: result.token } : undefined,
        h3Cell: result.h3Cell,
      };
    } catch (error: any) {
      console.warn('[Opacus DID] bootstrap failed:', error?.message || error);
      return { ok: true, stub: true, id: `did:otelai:${alias}`, alias, error: error?.message || 'did_bootstrap_failed' };
    }
  }

  async logEvent(eventType: string, payload: Record<string, any>) {
    if (!this.getAuthToken()) {
      return { ok: true, stub: true };
    }

    try {
      const response = await this.client.post(
        '/v1/events/log',
        { type: eventType, payload, timestamp: new Date().toISOString() },
        { headers: this.getHeaders(), timeout: 5000 }
      );
      return response.data;
    } catch (error: any) {
      console.debug('[Opacus Telemetry] Event log failed (non-critical):', error?.message || error);
      return { ok: false, stub: true };
    }
  }

  private _fallbackResponse(context: string): OpacusComputeResponse {
    const responses: Record<string, string> = {
      spa: '🧖 Spa hizmetimiz 9:00-20:00 arası açık. Masaj, sauna, aromaterapi sunuyoruz. Randevu almak ister misiniz?',
      restaurant: '🍽️ Resepsiyon binasında üç ayrı restoran var. Türk mutfağı, uluslararası ve hafif yemekler. Rezervasyon yapabilir miyim?',
      activity: '🎯 Otel hizmetlerimiz 24 saat açık. Dağcılık, yoga, kültür turları ve su sporları var. Hangisine katılmak istersiniz?',
      transfer: '🚗 Havaalanı ve şehir transferi 24 saat hazır. Nereden nereye gitmek istiyorsunuz?',
      room: '🛏️ Oda hizmetlerimiz 24 saat açık. Temizlik, yemek servisi, teknik destek - ne yardımcı olabilirim?',
      default: '🤖 Size yardımcı olmak istiyorum. Lütfen istediğinizi daha açık anlatabilir misiniz?',
    };

    let response = responses.default;
    const contextLower = (context || '').toLowerCase();
    for (const key of Object.keys(responses)) {
      if (key !== 'default' && contextLower.includes(key)) {
        response = responses[key];
        break;
      }
    }

    return { ok: true, stub: true, result: response, provider: 'Local Fallback', source: 'offline' };
  }
}
