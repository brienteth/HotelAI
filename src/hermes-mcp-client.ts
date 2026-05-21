import axios from 'axios';

/**
 * Hermes MCP Client
 * Wraps agent-kernel/hermes services for secure bot token management and Telegram messaging.
 */

export interface HermesMcpConfig {
  hermesUrl?: string;
  hermesApiKey?: string;
}

export class HermesMcpClient {
  private hermesUrl?: string;
  private hermesApiKey?: string;

  constructor(config: HermesMcpConfig) {
    this.hermesUrl = config.hermesUrl;
    this.hermesApiKey = config.hermesApiKey;
  }

  /**
   * Send a Telegram message via the secure Hermes MCP layer.
   * Token is handled server-side and never exposed to client.
   */
  async sendTelegramMessage(chatId: string, text: string): Promise<{ ok: boolean; messageId?: string; error?: string }> {
    if (!this.hermesUrl) {
      console.warn('[HermesMCP] No hermesUrl configured, using stub response');
      return { ok: true, messageId: `stub_${Date.now()}` };
    }

    try {
      const response = await axios.post(`${this.hermesUrl}/api/hermes/telegram/send`, 
        { chatId, text },
        {
          headers: this.hermesApiKey ? { Authorization: `Bearer ${this.hermesApiKey}` } : undefined,
          timeout: 10000
        }
      );
      return response.data;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('[HermesMCP] sendTelegramMessage failed:', msg);
      return { ok: false, error: msg };
    }
  }

  /**
   * Register a new Telegram bot token securely with the Hermes layer.
   * Token is encrypted and stored in the Hermes database.
   */
  async registerTelegramBot(botToken: string, botName: string): Promise<{ ok: boolean; botId?: string; error?: string }> {
    if (!this.hermesUrl) {
      return { ok: true, botId: `stub_bot_${Date.now()}` };
    }

    try {
      const response = await axios.post(`${this.hermesUrl}/api/hermes/telegram/register`,
        { botToken, botName },
        {
          headers: this.hermesApiKey ? { Authorization: `Bearer ${this.hermesApiKey}` } : undefined,
          timeout: 10000
        }
      );
      return response.data;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return { ok: false, error: msg };
    }
  }
}
