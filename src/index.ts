import dotenv from 'dotenv';
const dotenvResult = dotenv.config({ path: '/Users/bl10buer/Desktop/OtelAI/.env', override: true });
if (dotenvResult.error) {
  console.error('[ERROR] Failed to load .env:', dotenvResult.error);
}
console.error('[DEBUG] OPACUS_API_URL:', process.env.OPACUS_API_URL ? 'set' : 'NOT SET', 'VALUE:', process.env.OPACUS_API_URL);
console.error('[DEBUG] OPACUS_API_KEY:', process.env.OPACUS_API_KEY ? 'set' : 'NOT SET');
console.error('[DEBUG] OPACUS_DATA_TOKEN:', process.env.OPACUS_DATA_TOKEN ? 'set' : 'NOT SET');
console.error('[DEBUG] OPACUS_PAY_TOKEN:', process.env.OPACUS_PAY_TOKEN ? 'set' : 'NOT SET');
console.error('[DEBUG] TELEGRAM_BOT_TOKEN:', process.env.TELEGRAM_BOT_TOKEN ? 'set' : 'NOT SET', 'VALUE:', process.env.TELEGRAM_BOT_TOKEN?.substring(0, 10) + '...');
console.error('[DEBUG] TELEGRAM_STUB:', process.env.TELEGRAM_STUB ? 'set' : 'NOT SET', 'VALUE:', JSON.stringify(process.env.TELEGRAM_STUB));

import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import path from 'path';
import { searchHotels, reserveHotelRoom } from './hotels';
import { handleTelegramUpdate, sendTelegramMessage } from './telegram';
import { OpacusClient } from './opacus-client';
import { uploadMemory, runComputeTask } from './zeroG';
import { processGuestPreArrival, checkInGuestWithDigitalKey, GuestPreArrival } from './zk-passport';
import { handleStaffUpdate, assignTaskToStaff, getTaskStatus, Task } from './staff-telegram';
import { ConciergeAgent, ConciergeRequest } from './concierge-agent';
import { IoTAgent } from './agents/iot-agent';
import { BookingAgent } from './agents/booking-agent';
import { RoomPreparationAgent } from './agents/room-prep-agent';
import { ZKIdentityAgent } from './agents/zk-identity-agent';
import { LoyaltyAgent } from './agents/loyalty-agent';
import { PricingAgent } from './agents/pricing-agent';
import { MaintenanceAgent } from './agents/maintenance-agent';
import { TransferAgent } from './agents/transfer-agent';
import { db, GuestState } from './db';
import fs from 'fs';
import util from 'util';
const writeFile = util.promisify(fs.writeFile);
const readFile = util.promisify(fs.readFile);

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, '../public')));

const opacus = new OpacusClient({
  apiUrl: process.env.OPACUS_API_URL,
  apiKey: process.env.OPACUS_API_KEY,
  dataToken: process.env.OPACUS_DATA_TOKEN,
  payToken: process.env.OPACUS_PAY_TOKEN,
  stub: process.env.OPACUS_STUB === 'true',
});

// Load hotels data for multi-tenant support
let hotelsData: any[] = [];
try {
  hotelsData = require('../data/hotels.json');
} catch (err) {
  hotelsData = [];
}

// Initialize Agents
const concierge = new ConciergeAgent(opacus, hotelsData);
const iotAgent = new IoTAgent(opacus);
const bookingAgent = new BookingAgent(opacus);
const roomPrepAgent = new RoomPreparationAgent(opacus);
const zkIdentityAgent = new ZKIdentityAgent(opacus);
const loyaltyAgent = new LoyaltyAgent(opacus);
const pricingAgent = new PricingAgent(opacus);
const maintenanceAgent = new MaintenanceAgent(opacus);
const transferAgent = new TransferAgent(opacus);

// Database data folder and file schemas are managed in src/db.ts

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'otelai', time: new Date().toISOString() });
});

app.post('/api/hotels/search', async (req, res) => {
  const { query, lat, lng, radiusKm } = req.body;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ ok: false, error: 'lat and lng are required' });
  }

  const results = searchHotels({ query, lat, lng, radiusKm });
  await opacus.logEvent('hotel_search', { query, lat, lng, radiusKm, resultsCount: results.length });
  return res.json({ ok: true, results });
});

app.post('/api/hotels/reserve', async (req, res) => {
  const reservation = reserveHotelRoom(req.body);
  await opacus.logEvent('hotel_reservation', { reservationId: reservation.reservationId, hotelId: reservation.hotel.id, guestId: reservation.guestId });
  return res.json({ ok: true, reservation });
});

app.post('/api/telegram/webhook', async (req, res) => {
  try {
    const update = req.body;
    const result = await handleTelegramUpdate(update, {
      opacus,
      concierge,
      bookingAgent,
      roomPrepAgent,
      zkIdentityAgent,
      loyaltyAgent,
      pricingAgent,
      maintenanceAgent,
      transferAgent,
      iotAgent,
    });
    return res.json({ ok: true, result });
  } catch (error) {
    console.error('Telegram webhook error:', error);
    return res.status(500).json({ ok: false, error: 'telegram processing failed' });
  }
});

app.post('/api/hermes/telegram/send', async (req, res) => {
  const { chatId, text } = req.body;
  if (!chatId || !text) {
    return res.status(400).json({ ok: false, error: 'chatId and text are required' });
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return res.status(401).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN not configured' });
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' })
    });
    const data = await response.json() as any;
    if (data.ok) {
      return res.json({ ok: true, messageId: String(data.result.message_id) });
    }
    return res.json({ ok: false, error: data.description || 'unknown error' });
  } catch (error) {
    return res.status(500).json({ ok: false, error: String(error) });
  }
});

app.post('/api/hermes/telegram/register', async (req, res) => {
  const { botToken, botName } = req.body;
  if (!botToken || !botName) return res.status(400).json({ ok: false, error: 'botToken and botName required' });
  try {
    const { encryptToken, saveTokenRecord } = await import('./token-store');
    const { encrypted, iv, authTag } = encryptToken(botToken);
    const record = saveTokenRecord(botName, encrypted, iv, authTag);
    return res.json({ ok: true, botId: record.id });
  } catch (err) {
    console.error('Hermes register error', err);
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/hermes/telegram/list', async (_req, res) => {
  try {
    const { listTokenRecords } = await import('./token-store');
    const tokens = listTokenRecords();
    // Do not expose encrypted blob in API response by default
    const safe = tokens.map((t: any) => ({ id: t.id, botName: t.botName, createdAt: t.createdAt }));
    return res.json({ ok: true, tokens: safe });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/hermes/telegram/send-by-id', async (req, res) => {
  const { botId, chatId, text } = req.body;
  if (!botId || !chatId || !text) return res.status(400).json({ ok: false, error: 'botId, chatId and text required' });
  try {
    const { getTokenRecordById, decryptToken } = await import('./token-store');
    const rec = getTokenRecordById(botId);
    if (!rec) return res.status(404).json({ ok: false, error: 'bot record not found' });
    const token = decryptToken(rec.encrypted, rec.iv, rec.authTag);
    // send via Telegram API
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: String(chatId), text, parse_mode: 'Markdown' })
    });
    const data = await response.json();
    if (data.ok) return res.json({ ok: true, messageId: String(data.result.message_id) });
    return res.status(500).json({ ok: false, error: data.description || 'telegram error', raw: data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/guests/pre-arrival', async (req, res) => {
  const { guestId, passportImage, checkInDate } = req.body;
  if (!guestId || !passportImage || !checkInDate) {
    return res.status(400).json({ ok: false, error: 'guestId, passportImage (base64), and checkInDate required' });
  }

  try {
    const imageBuffer = Buffer.from(passportImage, 'base64');
    const preArrival = await processGuestPreArrival(guestId, imageBuffer, checkInDate);
    
    // Log to Opacus
    await opacus.logEvent('guest_pre_arrival', {
      guestId,
      name: preArrival.name,
      roomAssigned: preArrival.roomAssigned,
      status: preArrival.status,
      zkProofId: preArrival.zkProof.proofId
    });

    // Upload zk-proof to 0G for verification
    await uploadMemory(`guest:${guestId}:zkproof`, preArrival.zkProof);

    return res.json({ ok: true, preArrival });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/guests/check-in', async (req, res) => {
  const { guestId, digitalKey } = req.body;
  if (!guestId || !digitalKey) {
    return res.status(400).json({ ok: false, error: 'guestId and digitalKey required' });
  }

  try {
    // In production, retrieve preArrival from database
    // For now, simulate with stub data
    const preArrival: GuestPreArrival = {
      guestId,
      name: 'Test Guest',
      passport: {} as any,
      zkProof: {} as any,
      roomAssigned: 'R-245',
      digitalKeyGenerated: digitalKey,
      paymentVerified: true,
      checkInDate: new Date().toISOString().split('T')[0],
      status: 'ready',
      processedAt: new Date().toISOString()
    };

    const result = await checkInGuestWithDigitalKey(preArrival, digitalKey);
    
    if (result.ok) {
      await opacus.logEvent('guest_check_in', { guestId, roomAccess: result.roomAccess });
    }

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/0g/upload', async (req, res) => {
  const { key, payload } = req.body;
  if (!key || !payload) {
    return res.status(400).json({ ok: false, error: 'key and payload are required' });
  }
  const upload = await uploadMemory(key, payload);
  return res.json({ ok: true, upload });
});

app.post('/api/0g/compute', async (req, res) => {
  const { task } = req.body;
  if (!task) {
    return res.status(400).json({ ok: false, error: 'task payload is required' });
  }
  const result = await runComputeTask(task);
  return res.json({ ok: true, result });
});

// ========== PAYMENTS (OpacusPay) ==========
app.post('/api/payments/charge', async (req, res) => {
  const { amount, currency, guestId, metadata } = req.body;
  if (!amount) return res.status(400).json({ ok: false, error: 'amount required' });
  try {
    const payment = await opacus.createPaymentIntent(Number(amount), currency || 'TRY', guestId, metadata);
    await opacus.logEvent('payment.intent_created', { guestId, amount, currency, paymentId: payment.paymentId || payment.id });
    return res.json({ ok: true, payment });
  } catch (err) {
    console.error('Payment create error', err);
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/payments/verify', async (req, res) => {
  const { paymentId, payload } = req.body;
  if (!paymentId) return res.status(400).json({ ok: false, error: 'paymentId required' });
  // For now, mock verification. In production verify signature with OpacusPay public key / webhook
  await opacus.logEvent('payment.verified', { paymentId, payload });
  return res.json({ ok: true, verified: true, paymentId });
});

app.post('/api/guest/onboarding', async (req, res) => {
  const { guestId, hotelId, roomId, name, email, identityNumber, amount, currency } = req.body;
  if (!guestId || !hotelId || !roomId || !name || !email || !identityNumber || !amount) {
    return res.status(400).json({ ok: false, error: 'guestId, hotelId, roomId, name, email, identityNumber, amount required' });
  }

  try {
    const payment = await opacus.createPaymentIntent(Number(amount), currency || 'TRY', guestId, { hotelId, roomId, name, email, identityNumber });
    const paymentId = payment?.paymentId || payment?.id || `pay_stub_${Date.now()}`;
    const identity = await opacus.createIdentity(name || guestId);
    const state: GuestState = {
      guestId,
      hotelId,
      roomId,
      name,
      email,
      identityNumber,
      paymentAmount: Number(amount),
      paymentCurrency: currency || 'TRY',
      paymentId,
      registered: true,
      paymentDone: true,
      receptionConfirmed: false,
      roomReady: false,
      qrCode: `QR-${roomId}-${Date.now().toString().slice(-5)}`,
      did: identity?.id || `did:otelai:${guestId}`,
      wallet: {
        did: identity?.id || `did:otelai:${guestId}`,
        balance: 0,
        currency: 'USDC',
        address: `wallet_${guestId.slice(-6)}`,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.saveGuestState(state);
    await opacus.logEvent('guest_onboarding', { guestId, hotelId, roomId, amount, currency, did: state.did });
    return res.json({ ok: true, state, payment });
  } catch (err) {
    console.error('Guest onboarding error', err);
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/guest/state/:guestId', async (req, res) => {
  const guestId = req.params.guestId;
  if (!guestId) return res.status(400).json({ ok: false, error: 'guestId required' });
  const state = (await db.getGuestState(guestId)) || {
    guestId,
    hotelId: 'hotel-001',
    roomId: 'room-307',
    registered: false,
    paymentDone: false,
    receptionConfirmed: false,
    roomReady: false,
    did: `did:otelai:${guestId}`,
    wallet: {
      did: `did:otelai:${guestId}`,
      balance: 0,
      currency: 'USDC',
      address: `wallet_${guestId.slice(-6)}`,
    },
  };
  return res.json({ ok: true, state });
});

app.get('/api/guest/wallet/:guestId', async (req, res) => {
  const guestId = req.params.guestId;
  if (!guestId) return res.status(400).json({ ok: false, error: 'guestId required' });
  const state = await db.getGuestState(guestId);
  const wallet = state?.wallet || {
    did: `did:otelai:${guestId}`,
    balance: 0,
    currency: 'USDC',
    address: `wallet_${guestId.slice(-6)}`,
  };
  return res.json({ ok: true, wallet });
});

app.get('/api/opacus/verify-key', async (_req, res) => {
  const key = process.env.OPACUS_API_KEY;
  if (!key) {
    return res.status(400).json({ ok: false, error: 'OPACUS_API_KEY not configured' });
  }
  try {
    const response = await opacus.executeComputeTask({ type: 'key_verify', prompt: 'verify key', model: 'gpt-4-turbo', temperature: 0.1, maxTokens: 1 });
    return res.json({ ok: true, configured: true, stub: response.stub === true, response: response.result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/guest/:guestId/reception', async (req, res) => {
  const guestId = req.params.guestId;
  const state = await db.getGuestState(guestId);
  if (!state) {
    return res.status(404).json({ ok: false, error: 'guest not found' });
  }
  if (!state.paymentDone) {
    return res.status(400).json({ ok: false, error: 'payment not completed' });
  }

  state.receptionConfirmed = true;
  state.roomReady = true;
  state.receptionConfirmedAt = new Date().toISOString();
  await db.saveGuestState(state);
  await opacus.logEvent('guest_reception_confirmed', { guestId, hotelId: state.hotelId, roomId: state.roomId });
  return res.json({ ok: true, state });
});

// ========== STAFF BOT WEBHOOK ==========
app.post('/api/staff/webhook', async (req, res) => {
  try {
    const update = req.body;
    const result = await handleStaffUpdate(update, opacus);
    return res.json({ ok: true, result });
  } catch (error) {
    console.error('Staff bot webhook error:', error);
    return res.status(500).json({ ok: false, error: 'staff processing failed' });
  }
});

// ========== HOTEL AUTOMATION WEBHOOK ==========
app.post('/api/hotel/:hotelId/automation', async (req, res) => {
  try {
    const hotelId = req.params.hotelId;
    const event = req.body;
    // Log automation event into Opacus telemetry for auditing and routing
    await opacus.logEvent('hotel_automation_event', { hotelId, event });

    // Example: if event.type === 'doorbell' -> create task for staff
    if (event && event.type === 'doorbell') {
      const task = {
        taskId: `task_${Date.now()}`,
        hotelId,
        roomId: event.roomId || 'unknown',
        title: 'Kapı ziline bak',
        description: `Kapı zil etkinliği: ${JSON.stringify(event)}`,
        status: 'pending',
        priority: 'high',
        slaMinutes: 10,
        estimatedDuration: 5,
        dueAt: new Date(),
      } as any;
      // For now just log; staff assignment agent can ingest from this webhook
      console.log('Automation task created', task.taskId);
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error('Hotel automation webhook error:', err);
    return res.status(500).json({ ok: false, error: 'automation processing failed' });
  }
});

// ========== ADMIN: Hotel Staff Bot Mapping ==========
app.get('/api/admin/hotels', async (_req, res) => {
  try {
    const json = await db.getStaffMapping();
    return res.json({ ok: true, mappings: json });
  } catch (err) {
    console.error('Read staff mappings error:', err);
    return res.status(500).json({ ok: false, error: 'read_failed' });
  }
});

app.post('/api/admin/hotels', async (req, res) => {
  const { hotelId, staffBotToken } = req.body;
  if (!hotelId || !staffBotToken) return res.status(400).json({ ok: false, error: 'hotelId and staffBotToken required' });
  try {
    const json = await db.getStaffMapping();
    json[hotelId] = { staffBotToken };
    await db.saveStaffMapping(json);
    return res.json({ ok: true, hotelId });
  } catch (err) {
    console.error('Write staff mappings error:', err);
    return res.status(500).json({ ok: false, error: 'write_failed' });
  }
});

// ========== CONFIG ENDPOINT ==========
app.get('/api/config', async (_req, res) => {
  try {
    const ngrokUrl = await fetch('http://localhost:4040/api/tunnels')
      .then(r => r.json())
      .then(d => d.tunnels?.[0]?.public_url || 'http://localhost:4000')
      .catch(() => 'http://localhost:4000');
    
    return res.json({
      ok: true,
      ngrokUrl,
      apiKey: process.env.OPACUS_API_KEY ? '***' : 'not-set',
      miniAppUrl: `${ngrokUrl}/mini-app.html`,
    });
  } catch (err) {
    return res.json({
      ok: true,
      ngrokUrl: 'http://localhost:4000',
      miniAppUrl: 'http://localhost:4000/mini-app.html',
    });
  }
});

// ========== CONCIERGE AI CHAT (0G COMPUTE) ==========
app.post('/api/concierge/chat', async (req, res) => {
  const { guestId, hotelId, message, history } = req.body;
  
  if (!guestId || !hotelId || !message) {
    return res.status(400).json({ ok: false, error: 'guestId, hotelId, message required' });
  }

  try {
    // Detect request type from message content
    let requestType: 'spa' | 'dining' | 'activity' | 'transport' | 'roomservice' | 'special' = 'special';
    const msgLower = message.toLowerCase();
    
    if (msgLower.includes('spa') || msgLower.includes('masaj') || msgLower.includes('yoga')) {
      requestType = 'spa';
    } else if (msgLower.includes('yemek') || msgLower.includes('restoran') || msgLower.includes('akşam yemeği')) {
      requestType = 'dining';
    } else if (msgLower.includes('aktivite') || msgLower.includes('tur') || msgLower.includes('tour')) {
      requestType = 'activity';
    } else if (msgLower.includes('transfer') || msgLower.includes('havaalanı') || msgLower.includes('taşıma')) {
      requestType = 'transport';
    } else if (msgLower.includes('oda servisi') || msgLower.includes('room service')) {
      requestType = 'roomservice';
    }

    const conciergeAgent = process.env.CONCIERGE_AGENT || 'openclaw';
    const prompt = `You are ${conciergeAgent === 'hermes' ? 'Hermes' : 'OpenClaw'}-powered OtelAI, a luxury hospitality concierge assistant speaking Turkish.\nGuest: ${guestId} at Hotel: ${hotelId}\nChat History: ${history ? JSON.stringify(history.slice(-5)) : 'New conversation'}\nGuest Request: "${message}"\n\nProvide a warm, personalized response addressing their request. Keep it under 100 words.`;

    const chatResponse = conciergeAgent === 'hermes'
      ? await opacus.executePaidComputeTask({ type: 'concierge_reasoning', prompt, model: 'gpt-4-turbo', temperature: 0.7, maxTokens: 150 }, '0.05')
      : await opacus.executeComputeTask({ type: 'concierge_reasoning', prompt, model: 'gpt-4-turbo', temperature: 0.7, maxTokens: 150 });

    let aiResponse = chatResponse.result;

    // If 0G compute failed or returned stub, use local ConciergeAgent
    if (!aiResponse || chatResponse.stub === true) {
      const conciergeRequest: ConciergeRequest = {
        requestId: `req_${Date.now()}`,
        guestId,
        hotelId,
        type: requestType,
        content: message,
        requestedAt: new Date(),
        status: 'pending',
      };

      const conciergeResponse = await concierge.processRequest(conciergeRequest);
      
      // Format response from recommendations
      if (conciergeResponse.recommendations && conciergeResponse.recommendations.length > 0) {
        aiResponse = conciergeResponse.recommendations.join('\n');
      } else {
        aiResponse = '🤖 Üzgünüm, net bir sonuç bulamadım. Daha spesifik söyleyebilir misiniz?';
      }
    }

    // Log interaction
    await opacus.logEvent('concierge_chat', { guestId, hotelId, messageLength: message.length });

    return res.json({ 
      ok: true,
      response: aiResponse || 'AI Asistan geçici olarak müsait değil.',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Chat error:', error);
    return res.json({ 
      ok: true,
      response: '🤖 Üzgünüm, şu anda hizmet müsait değil. Lütfen daha sonra deneyin.',
      timestamp: new Date().toISOString(),
    });
  }
});

// ========== CONCIERGE SERVICE ==========
app.post('/api/concierge/request', async (req, res) => {
  const { guestId, hotelId, type, content, budget } = req.body;
  
  if (!guestId || !hotelId || !type || !content) {
    return res.status(400).json({ ok: false, error: 'guestId, hotelId, type, content required' });
  }

  const request: ConciergeRequest = {
    requestId: `req_${Date.now()}`,
    guestId,
    hotelId,
    type: type as any,
    content,
    requestedAt: new Date(),
    budget,
    status: 'pending',
  };

  const response = await concierge.processRequest(request);
  
  return res.json({ 
    ok: true, 
    requestId: request.requestId,
    recommendations: response.recommendations,
    suggestedPrice: response.suggestedPrice,
    availableSlots: response.availableSlots,
  });
});

// ========== TASK MANAGEMENT ==========
app.post('/api/tasks/create', async (req, res) => {
  const { hotelId, roomId, type, title, description, priority, slaMinutes } = req.body;
  
  if (!hotelId || !roomId || !type) {
    return res.status(400).json({ ok: false, error: 'hotelId, roomId, type required' });
  }

  const task: Task = {
    taskId: `task_${Date.now()}`,
    hotelId,
    roomId,
    type: type as any,
    title: title || `${type} task for ${roomId}`,
    description: description || '',
    priority: priority || 'medium',
    status: 'pending',
    dueAt: new Date(Date.now() + (slaMinutes || 60) * 60 * 1000),
    slaMinutes: slaMinutes || 60,
    estimatedDuration: 30,
  };

  const assignment = assignTaskToStaff(task);
  
  await opacus.logEvent('task_created', {
    taskId: task.taskId,
    type,
    assignedTo: assignment.assignedTo,
  });

  return res.json({
    ok: assignment.success,
    taskId: task.taskId,
    assignedTo: assignment.assignedTo,
    error: assignment.error,
  });
});

app.get('/api/tasks/:taskId', (req, res) => {
  const { taskId } = req.params;
  const task = getTaskStatus(taskId);
  
  if (!task) {
    return res.status(404).json({ ok: false, error: 'task not found' });
  }

  return res.json({ ok: true, task });
});

// ========== IOT DEVICE CONTROL ==========
app.post('/api/iot/control', async (req, res) => {
  const { guestId, hotelId, roomId, device, action, value, deviceType } = req.body;

  // Support both old format (device) and new format (deviceType)
  const actualDevice = deviceType || device;
  
  if (!roomId || !actualDevice || !action) {
    return res.status(400).json({ ok: false, error: 'roomId, device/deviceType, action required' });
  }

  try {
    // Use new IoTAgent for deviceType-based control
    if (deviceType) {
      const result = await iotAgent.controlDevice({
        roomId,
        hotelId: hotelId || 'hotel-001',
        deviceType: deviceType as any,
        action,
        value,
        guestId: guestId || 'guest'
      });
      
      if (result.success) {
        return res.json({ ok: true, message: result.message, status: result.status });
      } else {
        return res.status(400).json({ ok: false, error: result.message });
      }
    }

    // Fallback to old simulated format for backward compatibility
    const devices: { [key: string]: string[] } = {
      'lights': ['on', 'off', 'dim'],
      'ac': ['on', 'off', 'setTemp'],
      'curtains': ['open', 'close'],
      'tv': ['on', 'off', 'changeChannel'],
      'minibar': ['lock', 'unlock'],
      'door': ['lock', 'unlock'],
    };

    if (!devices[actualDevice] || !devices[actualDevice].includes(action)) {
      return res.status(400).json({ ok: false, error: 'invalid device or action' });
    }

    await opacus.logEvent('iot_control', {
      guestId,
      roomId,
      device: actualDevice,
      action,
      value,
    });

    const responses: { [key: string]: string } = {
      'on': `✅ ${actualDevice} açıldı`,
      'off': `✅ ${actualDevice} kapatıldı`,
      'dim': `✅ ${actualDevice} kısıldı (${value}%)`,
      'setTemp': `✅ ${actualDevice} ${value}°C'ye ayarlandı`,
      'open': `✅ ${actualDevice} açıldı`,
      'close': `✅ ${actualDevice} kapandı`,
      'lock': `✅ ${actualDevice} kilitlendi`,
      'unlock': `✅ ${actualDevice} kilidı açıldı`,
      'changeChannel': `✅ Kanal ${value}'e değiştirildi`,
    };

    return res.json({
      ok: true,
      message: responses[action] || 'Kontrol başarılı',
      status: action,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/iot/status/:roomId', (req, res) => {
  const { roomId } = req.params;
  
  // Simulated device status
  const status = {
    roomId,
    devices: {
      lights: { status: 'on', brightness: 75 },
      ac: { status: 'on', temperature: 22 },
      curtains: { status: 'open' },
      tv: { status: 'off', channel: 1 },
      minibar: { status: 'unlocked' },
      door: { status: 'locked' },
      occupancy: true,
      humidity: 45,
      airQuality: 'good',
    },
  };

  return res.json({ ok: true, ...status });
});

// ========== BOOKING AGENT ENDPOINTS ==========
app.post('/api/booking/reserve', async (req, res) => {
  const { guestId, hotelId, checkIn, checkOut, roomType, numberOfGuests } = req.body;
  if (!guestId || !hotelId || !checkIn || !checkOut || !roomType) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  try {
    const result = await bookingAgent.processBooking({
      guestId, hotelId, checkIn, checkOut, roomType, numberOfGuests: numberOfGuests || 1
    });
    return res.json({ ok: true, booking: result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/booking/cancel/:bookingId', async (req, res) => {
  const { bookingId } = req.params;
  try {
    const result = await bookingAgent.cancelBooking(bookingId);
    return res.json({ ok: true, cancellation: result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== ROOM PREPARATION AGENT ENDPOINTS ==========
app.post('/api/room-prep/plan', async (req, res) => {
  const { roomId, hotelId, guestProfile } = req.body;
  if (!roomId || !hotelId || !guestProfile) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  try {
    const tasks = await roomPrepAgent.planRoomPrep({ roomId, hotelId, guestProfile });
    return res.json({ ok: true, tasks });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/room-prep/complete-task/:taskId', async (req, res) => {
  const { taskId } = req.params;
  const { roomId } = req.body;
  
  if (!taskId || !roomId) {
    return res.status(400).json({ ok: false, error: 'taskId and roomId required' });
  }

  try {
    const success = await roomPrepAgent.completeTask(taskId, roomId);
    return res.json({ ok: success });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/room-prep/status/:roomId', async (req, res) => {
  const { roomId } = req.params;
  try {
    const status = await roomPrepAgent.getRoomPrepStatus(roomId);
    return res.json({ ok: true, status });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== ZK IDENTITY AGENT ENDPOINTS ==========
app.post('/api/zk-identity/generate-proof', async (req, res) => {
  const { guestId, hotelId, passportPhotoBase64, selfiePhotoBase64 } = req.body;
  if (!guestId || !hotelId) {
    return res.status(400).json({ ok: false, error: 'guestId and hotelId required' });
  }

  try {
    const proof = await zkIdentityAgent.generateIdentityProof({
      guestId, hotelId, passportPhotoBase64, selfiePhotoBase64
    });
    return res.json({ ok: true, proof });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/zk-identity/verify/:guestId/:hotelId', async (req, res) => {
  const { guestId, hotelId } = req.params;
  try {
    const verified = await zkIdentityAgent.verifyGuestIdentity(guestId, hotelId);
    return res.json({ ok: true, verified });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== LOYALTY AGENT ENDPOINTS ==========
app.post('/api/loyalty/add-points', async (req, res) => {
  const { guestId, points, reason } = req.body;
  if (!guestId || !points) {
    return res.status(400).json({ ok: false, error: 'guestId and points required' });
  }

  try {
    const profile = await loyaltyAgent.addPoints(guestId, points, reason || 'activity');
    return res.json({ ok: true, profile });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/loyalty/redeem', async (req, res) => {
  const { guestId, points } = req.body;
  if (!guestId || !points) {
    return res.status(400).json({ ok: false, error: 'guestId and points required' });
  }

  try {
    const result = await loyaltyAgent.redeemPoints(guestId, points);
    return res.json({ ok: true, redemption: result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/loyalty/profile/:guestId', async (req, res) => {
  const { guestId } = req.params;
  try {
    const profile = await loyaltyAgent.getProfile(guestId);
    const offers = await loyaltyAgent.getSpecialOffers(guestId);
    return res.json({ ok: true, profile, offers });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== PRICING AGENT ENDPOINTS ==========
app.post('/api/pricing/calculate', async (req, res) => {
  const { roomType, checkIn, checkOut, hotelId, occupancyRate } = req.body;
  if (!roomType || !checkIn || !checkOut || !hotelId) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  try {
    const pricing = await pricingAgent.calculateDynamicPrice({
      roomType, checkIn, checkOut, hotelId, occupancyRate
    });
    return res.json({ ok: true, pricing });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== MAINTENANCE AGENT ENDPOINTS ==========
app.post('/api/maintenance/create-ticket', async (req, res) => {
  const { roomId, hotelId, issueType, description } = req.body;
  if (!roomId || !hotelId || !issueType || !description) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  try {
    const ticket = await maintenanceAgent.createTicket(roomId, hotelId, {
      type: issueType as any, description
    });
    return res.json({ ok: true, ticket });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/maintenance/assign/:ticketId', async (req, res) => {
  const { ticketId } = req.params;
  const { staffMemberId } = req.body;
  
  if (!ticketId || !staffMemberId) {
    return res.status(400).json({ ok: false, error: 'ticketId and staffMemberId required' });
  }

  try {
    const ticket = await maintenanceAgent.assignTicket(ticketId, staffMemberId);
    return res.json({ ok: true, ticket });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/maintenance/resolve/:ticketId', async (req, res) => {
  const { ticketId } = req.params;
  try {
    const ticket = await maintenanceAgent.resolveTicket(ticketId);
    return res.json({ ok: true, ticket });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/maintenance/open/:hotelId', async (req, res) => {
  const { hotelId } = req.params;
  try {
    const tickets = await maintenanceAgent.getOpenTickets(hotelId);
    return res.json({ ok: true, tickets });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== TRANSFER AGENT ENDPOINTS ==========
app.post('/api/transfer/book', async (req, res) => {
  const { guestId, hotelId, fromLocation, toLocation, pax, transferType } = req.body;
  if (!guestId || !hotelId || !fromLocation || !toLocation || !pax) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  try {
    const transfer = await transferAgent.bookTransfer({
      guestId, hotelId, fromLocation, toLocation, pax, transferType: transferType || 'custom'
    });
    return res.json({ ok: true, transfer });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.post('/api/transfer/assign-driver/:transferId', async (req, res) => {
  const { transferId } = req.params;
  const { driverId } = req.body;
  
  if (!transferId || !driverId) {
    return res.status(400).json({ ok: false, error: 'transferId and driverId required' });
  }

  try {
    const transfer = await transferAgent.assignDriver(transferId, driverId);
    return res.json({ ok: true, transfer });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

app.get('/api/transfer/status/:transferId', async (req, res) => {
  const { transferId } = req.params;
  try {
    const transfer = await transferAgent.getTransferStatus(transferId);
    return res.json({ ok: true, transfer });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== DASHBOARD STATS ENDPOINT ==========
app.get('/api/dashboard/stats', async (_req, res) => {
  try {
    const stats = {
      occupancyRate: 75,
      todayRevenue: 15000,
      activeGuests: 45,
      pendingTasks: 12,
      averageRating: 4.8,
      maintenanceTickets: 8,
      avgDailyRate: 350,
      avgDailyRateChange: '+5.2%',
      avgDailyRateUp: true,
      dynamicPricing: [
        { roomType: 'Standard', basePrice: 280, dynamicPrice: 320, multiplier: 1.14 },
        { roomType: 'Deluxe', basePrice: 420, dynamicPrice: 490, multiplier: 1.17 },
        { roomType: 'Suite', basePrice: 700, dynamicPrice: 875, multiplier: 1.25 },
      ],
      satisfactionScore: 4.7,
      satisfactionChange: '+0.3',
      satisfactionUp: true,
      predictedMaintenance: [
        { roomId: 'R-307', issue: 'Klima filtresi değişimi', risk: 'medium', etaDays: 14 },
        { roomId: 'R-201', issue: 'Batarya değişimi', risk: 'low', etaDays: 45 },
        { roomId: 'R-105', issue: 'Su kazığı sızıntı', risk: 'high', etaDays: 3 },
      ],
      staffPerformance: [
        { id: 'staff-001', name: 'Ahmet', slaCompliance: 98, reputation: 4.9 },
        { id: 'staff-002', name: 'Fatma', slaCompliance: 95, reputation: 4.7 },
      ],
      revenueData: [
        { day: 'Pzt', revenue: 12000 },
        { day: 'Sal', revenue: 14000 },
        { day: 'Çar', revenue: 11500 },
        { day: 'Per', revenue: 16500 },
        { day: 'Cum', revenue: 19000 },
        { day: 'Cmt', revenue: 22000 },
        { day: 'Paz', revenue: 18500 },
      ],
      alerts: [
        { type: 'urgent', message: 'Oda 307 arızası', timestamp: '2 min önce' },
        { type: 'warning', message: 'Doluluk %85', timestamp: '15 min önce' },
      ],
    };
    return res.json({ ok: true, stats });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
});

// ========== ADMIN ENDPOINT: Hotel Management ==========
app.post('/api/admin/hotels/register', async (req, res) => {
  const { hotelId, hotelName, city, totalRooms, staffBotToken } = req.body;
  
  if (!hotelId || !hotelName || !staffBotToken) {
    return res.status(400).json({ ok: false, error: 'Missing required fields' });
  }

  try {
    const json = await db.getStaffMapping();
    json[hotelId] = {
      hotelName,
      city,
      totalRooms,
      staffBotToken,
      registeredAt: new Date().toISOString(),
    };
    await db.saveStaffMapping(json);

    await opacus.logEvent('admin.hotel_registered', { hotelId, hotelName });

    return res.json({
      ok: true,
      message: 'Hotel registered successfully',
      hotelId,
    });
  } catch (err) {
    console.error('Hotel registration error:', err);
    return res.status(500).json({ ok: false, error: 'Registration failed' });
  }
});

app.get('/api/admin/hotels', async (_req, res) => {
  try {
    const hotels = await db.getStaffMapping();
    return res.json({ ok: true, hotels });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to fetch hotels' });
  }
});

// ========== TEST ENDPOINT ==========
app.get('/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString(), status: 'healthy' });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`OtelAI server listening on http://localhost:${port}`);
});
