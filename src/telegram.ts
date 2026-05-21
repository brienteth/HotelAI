import axios from 'axios';
import crypto from 'crypto';
import { OpacusClient } from './opacus-client';
import { db, GuestProfile } from './db';
import { processGuestPreArrival, checkInGuestWithDigitalKey, GuestPreArrival } from './zk-passport';
import type { BookingAgent } from './agents/booking-agent';
import type { ConciergeAgent } from './concierge-agent';
import type { RoomPreparationAgent } from './agents/room-prep-agent';
import type { ZKIdentityAgent } from './agents/zk-identity-agent';
import type { LoyaltyAgent } from './agents/loyalty-agent';
import type { PricingAgent } from './agents/pricing-agent';
import type { MaintenanceAgent } from './agents/maintenance-agent';
import type { TransferAgent } from './agents/transfer-agent';
import type { IoTAgent } from './agents/iot-agent';
import { searchHotels } from './hotels';

function getTelegramApiBase(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  return token ? `https://api.telegram.org/bot${token}` : '';
}

function getMiniAppUrl(): string {
  return process.env.MINI_APP_URL || process.env.PUBLIC_URL || '';
}

function isTelegramStub(): boolean {
  return !!process.env.TELEGRAM_STUB || getTelegramApiBase() === '';
}

export interface TelegramDependencies {
  opacus: OpacusClient;
  concierge: ConciergeAgent;
  bookingAgent: BookingAgent;
  roomPrepAgent: RoomPreparationAgent;
  zkIdentityAgent: ZKIdentityAgent;
  loyaltyAgent: LoyaltyAgent;
  pricingAgent: PricingAgent;
  maintenanceAgent: MaintenanceAgent;
  transferAgent: TransferAgent;
  iotAgent: IoTAgent;
}

export interface TelegramGuestProfile {
  telegramId: string;
  chatId: string;
  language: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  did?: string;
  loyaltyTier: 'Silver' | 'Gold' | 'Platinum' | 'Bronze';
  loyaltyPoints: number;
  loyaltyHistory: Array<{ date: string; points: number; reason: string }>;
  activeBooking?: {
    bookingId: string;
    hotelId: string;
    hotelName: string;
    roomNumber: string;
    checkIn: string;
    checkOut: string;
    pricePerNight: number;
    totalPrice: number;
    status: 'confirmed' | 'ready' | 'checked_in' | 'checked_out' | 'cancelled';
  };
  currentStay?: {
    digitalKey: string;
    keyExpiresAt: string;
  };
  dialogState: string;
  pendingFlow?: any;
  createdAt: string;
  updatedAt: string;
}

const translations: Record<string, Record<string, string>> = {
  tr: {
    welcome: '👋 OtelAI Otel Asistanı\'na hoş geldiniz!',
    firstTouch: '🏨 Otelinizi Telegram üzerinden keşfedin, rezervasyon yapın, check-in olun ve oda hizmetlerinizi yönetin.',
    discoverCta: '🏨 Otel Bul',
    existingBookingCta: '🔑 Rezervasyonum Var',
    guestCta: '✨ Misafir Olarak Devam',
    startHelp: 'Ana menüyü görmek için aşağıdaki seçenekleri kullanabilirsiniz.',
    noBooking: 'Şu anda aktif bir rezervasyonunuz bulunmuyor. /reserve komutunu kullanarak rezervasyon yapabilirsiniz.',
    registrationAskName: 'Lütfen adınızı ve soyadınızı yazın, kaydınızı tamamlayalım.',
    registrationAskEmail: 'Teşekkürler! Şimdi e-posta adresinizi paylaşır mısınız?',
    registrationComplete: '✅ Kayıt tamamlandı! Opacus DID: %s\nSadakat hesabınız aktifleştirildi. Ana menüye dönmek için /help yazabilirsiniz.',
    help: '📌 Komutlar:\n/start - Başlangıç menüsü\n/reserve - Rezervasyon sihirbazı\n/checkin - Check-in başlat\n/checkout - Check-out\n/key - Dijital anahtar\n/room - Oda kontrolleri\n/concierge - Concierge ile konuş\n/service - Oda servisi\n/spa - Spa rezervasyonu\n/restaurant - Restoran önerileri\n/activities - Aktiviteler\n/transfer - Transfer talebi\n/invoice - Faturanız\n/loyalty - Sadakat durumunuz\n/upgrade - Oda yükseltme\n/lateout - Geç çıkış talebi\n/plan - Seyahat planı\n/settings - Tercihleriniz',
    menuReply: 'Ana menüye hoş geldiniz. Aşağıdaki seçeneklerden birini seçin.',
    commandHint: 'Bir komut seçin veya mesaj yazın. Örnek: /reserve istanbul',
    unknown: 'Üzgünüm, bunu anlayamadım. Lütfen komutlardan birini kullanın veya Concierge için bir istek yazın.',
    createdTicket: '✅ Talebiniz alındı. Personel en kısa sürede sizinle iletişime geçecek.',
    diningIntro: '🍽️ Restoran önerileri için lütfen kategori seçin veya doğrudan mesaj yazın.',
    checkinAskPassportPhoto: 'Check-in sürecini başlatmak için lütfen pasaportunuzun fotoğrafını gönderin.',
    checkinProcessing: 'Pasaportiniz işleniyor, lütfen birkaç saniye bekleyin...',
    checkinReady: 'Pre-arrival tamamlandı. Dijital anahtarınız hazır, check-in işleminiz tamamlanıyor...',
    checkinCompleted: '✅ Check-in başarıyla tamamlandı. Odanız: %s. Dijital anahtarınız aktif.',
    checkinFailed: '⚠️ Check-in sırasında bir sorun oluştu: %s',
  },
  de: {
    welcome: '👋 Willkommen beim OtelAI Hotel-Assistenten!',
    firstTouch: '🏨 Entdecken, buchen, einchecken und Ihr Zimmer über Telegram steuern.',
    discoverCta: '🏨 Hotel finden',
    existingBookingCta: '🔑 Ich habe eine Buchung',
    guestCta: '✨ Als Gast fortfahren',
    startHelp: 'Verwenden Sie das Menü unten oder geben Sie einen Befehl ein.',
    noBooking: 'Keine aktive Reservierung gefunden. Verwenden Sie /reserve, um ein Zimmer zu buchen.',
    registrationAskName: 'Bitte senden Sie Ihren vollständigen Namen, um die Registrierung abzuschließen.',
    registrationAskEmail: 'Danke! Bitte senden Sie jetzt Ihre E-Mail-Adresse.',
    registrationComplete: '✅ Registrierung abgeschlossen! Ihre Opacus DID ist %s\nIhr Treuekonto wurde aktiviert.',
    help: '📌 Befehle:\n/start\n/reserve\n/checkin\n/checkout\n/key\n/room\n/concierge\n/service\n/spa\n/restaurant\n/activities\n/transfer\n/invoice\n/loyalty\n/upgrade\n/lateout\n/plan\n/settings',
    menuReply: 'Willkommen im Hauptmenü. Wählen Sie eine Option aus.',
    commandHint: 'Wählen Sie einen Befehl oder senden Sie eine Nachricht. Beispiel: /reserve berlin',
    unknown: 'Entschuldigung, das habe ich nicht verstanden. Bitte verwenden Sie einen Befehl oder fragen Sie den Concierge.',
    createdTicket: '✅ Ihre Anfrage wurde erfasst. Das Personal wird Sie in Kürze kontaktieren.',
    diningIntro: '🍽️ Wählen Sie eine Restaurantkategorie oder senden Sie Ihre Anfrage direkt.',
  },
  ru: {
    welcome: '👋 Добро пожаловать в OtelAI Hotel Assistant!',
    firstTouch: '🏨 Найдите, забронируйте, зарегистрируйтесь и управляйте комнатой через Telegram.',
    discoverCta: '🏨 Найти отель',
    existingBookingCta: '🔑 У меня есть бронь',
    guestCta: '✨ Продолжить как гость',
    startHelp: 'Используйте меню ниже или введите команду для продолжения.',
    noBooking: 'Активных бронирований не найдено. Используйте /reserve для бронирования.',
    registrationAskName: 'Пожалуйста, отправьте ваше полное имя для завершения регистрации.',
    registrationAskEmail: 'Спасибо! Теперь отправьте ваш адрес электронной почты.',
    registrationComplete: '✅ Регистрация завершена! Ваш Opacus DID: %s\nВаша программа лояльности активирована.',
    help: '📌 Команды:\n/start\n/reserve\n/checkin\n/checkout\n/key\n/room\n/concierge\n/service\n/spa\n/restaurant\n/activities\n/transfer\n/invoice\n/loyalty\n/upgrade\n/lateout\n/plan\n/settings',
    menuReply: 'Добро пожаловать в главное меню. Выберите опцию ниже.',
    commandHint: 'Выберите команду или отправьте сообщение. Пример: /reserve istanbul',
    unknown: 'Извините, я не понял. Используйте команду или обратитесь к консьержу.',
    createdTicket: '✅ Ваш запрос зарегистрирован. Служба поддержки свяжется с вами скоро.',
    diningIntro: '🍽️ Выберите категорию ресторана или отправьте запрос напрямую.',
  },
  ar: {
    welcome: '👋 مرحبًا بك في مساعد فندق OtelAI!',
    firstTouch: '🏨 اكتشف الفندق، احجز، سجل الوصول وتحكم في غرفتك عبر Telegram.',
    discoverCta: '🏨 البحث عن فندق',
    existingBookingCta: '🔑 لدي حجز',
    guestCta: '✨ المتابعة كضيف',
    startHelp: 'استخدم القائمة أدناه أو اكتب أمرًا للمتابعة.',
    noBooking: 'لا يوجد حجز نشط. استخدم /reserve للحجز.',
    registrationAskName: 'يرجى إرسال اسمك الكامل لإكمال التسجيل.',
    registrationAskEmail: 'شكرًا! الآن أرسل بريدك الإلكتروني.',
    registrationComplete: '✅ تم التسجيل! معرف Opacus الخاص بك هو %s\nتم تفعيل حساب الولاء الخاص بك.',
    help: '📌 الأوامر:\n/start\n/reserve\n/checkin\n/checkout\n/key\n/room\n/concierge\n/service\n/spa\n/restaurant\n/activities\n/transfer\n/invoice\n/loyalty\n/upgrade\n/lateout\n/plan\n/settings',
    menuReply: 'مرحبًا بك في القائمة الرئيسية. اختر خيارًا أدناه.',
    commandHint: 'اختر أمرًا أو أرسل رسالة. مثال: /reserve istanbul',
    unknown: 'عذرًا، لم أفهم ذلك. استخدم أمرًا أو اطلب المساعدة من الكونسيرج.',
    createdTicket: '✅ تم استلام طلبك. سيتواصل معك الموظف قريبًا.',
    diningIntro: '🍽️ اختر فئة مطعم أو أرسل طلبك مباشرة.',
  },
  en: {
    welcome: '👋 Welcome to OtelAI Hotel Assistant!',
    startHelp: 'Use the menu below or type a command to continue.',
    firstTouch: '🏨 Discover, book, check in, and control your room from Telegram.',
    discoverCta: '🏨 Find a Hotel',
    existingBookingCta: '🔑 I Have a Booking',
    guestCta: '✨ Continue as Guest',
    noBooking: 'No active reservation found. Use /reserve to book a room.',
    registrationAskName: 'Please send your full name to complete registration.',
    registrationAskEmail: 'Thanks! Now send your email address.',
    registrationComplete: '✅ Registration complete! Your Opacus DID is %s\nYour loyalty account is activated.',
    help: '📌 Commands:\n/start\n/reserve\n/checkin\n/checkout\n/key\n/room\n/concierge\n/service\n/spa\n/restaurant\n/activities\n/transfer\n/invoice\n/loyalty\n/upgrade\n/lateout\n/plan\n/settings',
    menuReply: 'Welcome to the main menu. Choose an option below.',
    commandHint: 'Select a command or send a message. Example: /reserve istanbul',
    unknown: 'Sorry, I could not understand that. Use a command or ask Concierge for help.',
    createdTicket: '✅ Your request has been recorded. Staff will contact you shortly.',
    diningIntro: '🍽️ Choose a restaurant category or send your request directly.',
    checkinAskPassportPhoto: 'Please send a photo of your passport to start check-in.',
    checkinProcessing: 'Processing your passport, please wait a few seconds...',
    checkinReady: 'Pre-arrival completed. Your digital key is ready, finalizing check-in...',
    checkinCompleted: '✅ Check-in completed successfully. Your room is %s. Your digital key is active.',
    checkinFailed: '⚠️ Check-in failed: %s',
  }
};

function t(lang: string, key: string, ...args: any[]) {
  const template = translations[lang]?.[key] || translations['en'][key] || key;
  if (!args.length) return template;
  return template.replace(/%s/g, () => String(args.shift()));
}

function sanitizeLanguage(code: string) {
  const lower = (code || 'tr').toLowerCase();
  if (lower.startsWith('tr')) return 'tr';
  if (lower.startsWith('en')) return 'en';
  if (lower.startsWith('de')) return 'de';
  if (lower.startsWith('ru')) return 'ru';
  if (lower.startsWith('ar')) return 'ar';
  return 'tr';
}

function createGuestId(chatId: string) {
  return `guest_${crypto.createHash('sha256').update(chatId + Date.now()).digest('hex').slice(0, 12)}`;
}

async function getOrCreateGuestProfile(chatId: string, from: any, language: string): Promise<TelegramGuestProfile> {
  let profile = (await db.getGuestProfile(chatId)) as TelegramGuestProfile | undefined;
  if (!profile) {
    const firstName = String(from?.first_name || '').trim();
    const lastName = String(from?.last_name || '').trim();
    profile = {
      telegramId: String(from?.id || chatId),
      chatId,
      language,
      firstName,
      lastName,
      email: undefined,
      phoneNumber: undefined,
      did: undefined,
      loyaltyTier: 'Bronze',
      loyaltyPoints: 0,
      loyaltyHistory: [],
      dialogState: 'idle',
      pendingFlow: undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.saveGuestProfile(profile as GuestProfile);
  }
  return profile;
}

async function updateGuestProfile(profile: TelegramGuestProfile) {
  profile.updatedAt = new Date().toISOString();
  await db.saveGuestProfile(profile as GuestProfile);
}

async function answerCallbackQuery(callbackQueryId: string, text: string) {
  const telegramApiBase = getTelegramApiBase();
  if (isTelegramStub()) return { ok: true, stub: true };
  return axios.post(`${telegramApiBase}/answerCallbackQuery`, {
    callback_query_id: callbackQueryId,
    text,
    show_alert: false,
  });
}

export async function sendTelegramMessage(chatId: string, text: string) {
  const telegramApiBase = getTelegramApiBase();
  if (isTelegramStub()) {
    console.debug('[Telegram] stub send', chatId, text);
    return { ok: true, stub: true, chatId, text };
  }
  console.debug('[Telegram] sendMessage to', chatId, 'text:', text.substring(0, 50));
  try {
    const response = await axios.post(`${telegramApiBase}/sendMessage`, {
      chat_id: chatId,
      text,
      parse_mode: 'Markdown',
    });
    return response.data;
  } catch (error: any) {
    console.error('[Telegram] sendMessage failed:', error?.response?.data || error.message || error);
    return { ok: false, stub: true, chatId, text, error: error?.response?.data || error?.message || String(error) };
  }
}

export async function sendTelegramMessageWithMarkup(chatId: string, text: string, replyMarkup?: any) {
  const telegramApiBase = getTelegramApiBase();
  if (isTelegramStub()) {
    console.debug('[Telegram] stub send (markup)', chatId, text);
    return { ok: true, stub: true, chatId, text, replyMarkup };
  }
  const payload: any = {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
  };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  try {
    const response = await axios.post(`${telegramApiBase}/sendMessage`, payload);
    return response.data;
  } catch (error: any) {
    console.error('[Telegram] sendMessageWithMarkup failed:', error?.response?.data || error.message || error);
    return { ok: false, stub: true, chatId, text, replyMarkup, error: error?.response?.data || error?.message || String(error) };
  }
}

async function resolveMiniAppUrl(action?: string, guestId?: string, hotelId?: string) {
  const defaultUrl = 'https://b891-78-186-104-243.ngrok-free.app/mini-app.html';
  try {
    const response = await axios.get('http://127.0.0.1:4040/api/tunnels', { timeout: 1000 });
    const publicUrl = response.data?.tunnels?.[0]?.public_url;
    if (publicUrl) {
      return `${publicUrl.replace(/\/$/, '')}/mini-app.html${action ? `?action=${action}&guestId=${guestId || ''}&hotelId=${hotelId || ''}` : ''}`;
    }
  } catch (err) {
    console.warn('[Telegram] ngrok API unavailable, falling back to PUBLIC_URL/env');
  }
  if (process.env.MINI_APP_URL) {
    const base = process.env.MINI_APP_URL.replace(/\/$/, '');
    return `${base}${action ? `?action=${action}&guestId=${guestId || ''}&hotelId=${hotelId || ''}` : ''}`;
  }
  const envUrl = process.env.PUBLIC_URL ? process.env.PUBLIC_URL.replace(/\/$/, '') : defaultUrl.replace(/\/mini-app.html$/, '');
  return `${envUrl}/mini-app.html${action ? `?action=${action}&guestId=${guestId || ''}&hotelId=${hotelId || ''}` : ''}`;
}

async function fetchTelegramMediaBuffer(fileId: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('Telegram bot token not configured');
  const apiBase = `https://api.telegram.org/bot${token}`;
  const fileInfo = await axios.get(`${apiBase}/getFile`, { params: { file_id: fileId } });
  const filePath = fileInfo.data?.result?.file_path;
  if (!filePath) {
    throw new Error('Telegram file path missing');
  }
  const fileUrl = `https://api.telegram.org/file/bot${token}/${filePath}`;
  const response = await axios.get(fileUrl, { responseType: 'arraybuffer' });
  return Buffer.from(response.data);
}

async function finalizeCheckin(profile: TelegramGuestProfile, deps: TelegramDependencies) {
  const preArrival: GuestPreArrival | undefined = profile.pendingFlow?.preArrival;
  if (!profile.activeBooking || !preArrival || !preArrival.digitalKeyGenerated) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinFailed', 'Pre-arrival kaydı bulunamadı.'));
  }

  const result = await checkInGuestWithDigitalKey(preArrival, preArrival.digitalKeyGenerated);
  if (!result.ok) {
    await deps.opacus.logEvent('telegram_checkin_failed', { chatId: profile.chatId, bookingId: profile.activeBooking.bookingId, error: result.message });
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinFailed', result.message));
  }

  profile.activeBooking.status = 'checked_in';
  profile.dialogState = 'idle';
  profile.pendingFlow = undefined;
  await updateGuestProfile(profile);

  await deps.opacus.logEvent('telegram_checkin_completed', {
    chatId: profile.chatId,
    bookingId: profile.activeBooking.bookingId,
    room: result.roomAccess,
  });

  return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinCompleted', result.roomAccess || profile.activeBooking.roomNumber));
}

async function handleCheckinPhoto(profile: TelegramGuestProfile, message: any, deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'noBooking'));
  }

  const photoEntry = Array.isArray(message.photo) ? message.photo[message.photo.length - 1] : undefined;
  const fileId = photoEntry?.file_id || message.document?.file_id;
  if (!fileId) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinFailed', 'Fotoğraf algılanamadı. Lütfen pasaport fotoğrafı gönderin.'));
  }

  await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinProcessing'));
  try {
    const buffer = await fetchTelegramMediaBuffer(fileId);
    const checkInDate = profile.activeBooking.checkIn || new Date().toISOString().split('T')[0];
    const preArrival = await processGuestPreArrival(profile.telegramId, buffer, checkInDate);

    const proof = await deps.zkIdentityAgent.generateIdentityProof({
      guestId: profile.telegramId,
      hotelId: profile.activeBooking.hotelId,
      passportPhotoBase64: buffer.toString('base64')
    });

    profile.pendingFlow = { preArrival, proof };
    profile.currentStay = {
      digitalKey: preArrival.digitalKeyGenerated || `key_${Date.now().toString(36)}`,
      keyExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
    profile.activeBooking.status = 'ready';
    profile.dialogState = 'idle';
    await updateGuestProfile(profile);

    await deps.opacus.logEvent('telegram_prearrival_completed', {
      chatId: profile.chatId,
      bookingId: profile.activeBooking.bookingId,
      roomAssigned: preArrival.roomAssigned,
      zkProofId: proof.proofId,
    });

    const readyMessage = `${t(profile.language, 'checkinReady')}
Odanız: ${preArrival.roomAssigned}
Dijital anahtar hazırlanıyor...`;
    await sendTelegramMessage(profile.chatId, readyMessage);
    return await finalizeCheckin(profile, deps);
  } catch (err: any) {
    await deps.opacus.logEvent('telegram_prearrival_failed', {
      chatId: profile.chatId,
      bookingId: profile.activeBooking.bookingId,
      error: String(err),
    });
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinFailed', String(err.message || err)));
  }
}

function formatHotelList(hotels: any[]) {
  if (!hotels.length) return 'Maalesef bu bölgede uygun otel bulunamadı.';
  return hotels.slice(0, 4).map((hotel, idx) => `*${idx + 1}.* ${hotel.name} - ${hotel.rating}/5\n${hotel.address}\nFiyat: ${hotel.dynamicPrice || 280}₺ gecelik\nTags: ${hotel.tags.join(', ')}`).join('\n\n');
}

function buildMainMenuMarkup(profile: TelegramGuestProfile) {
  const miniAppUrl = getMiniAppUrl();
  const rows: any[] = [
    [{ text: t(profile.language, 'discoverCta'), callback_data: 'cmd:discover' }, { text: t(profile.language, 'existingBookingCta'), callback_data: 'cmd:reservations' }],
    [{ text: '🛎 Concierge', callback_data: 'cmd:concierge' }, { text: '🍽 Servisler', callback_data: 'cmd:service' }],
    [{ text: '⭐ Sadakatim', callback_data: 'cmd:loyalty' }, { text: '💳 Faturalarım', callback_data: 'cmd:invoice' }],
    [{ text: '⚙️ Ayarlar', callback_data: 'cmd:settings' }],
  ];
  if (miniAppUrl) {
    rows.unshift([{ text: t(profile.language, 'guestCta'), callback_data: 'cmd:guest' }]);
    rows.push([{ text: '📱 Mini App Aç', web_app: { url: miniAppUrl } }]);
  }
  return { inline_keyboard: rows } as any;
}

async function sendMainMenu(profile: TelegramGuestProfile) {
  const miniAppUrl = await resolveMiniAppUrl('home', profile.telegramId, profile.activeBooking?.hotelId);
  const hello = profile.firstName ? `Merhaba ${profile.firstName}!` : t(profile.language, 'welcome');
  const body = `${t(profile.language, 'startHelp')}\n\n${t(profile.language, 'commandHint')}`;
  const footer = miniAppUrl ? `\n📱 Mini App: ${miniAppUrl}` : '';
  const text = `${hello}\n${body}${footer}`;
  const markup = buildMainMenuMarkup(profile);
  if (miniAppUrl) {
    // prepend web_app button for mini app (cast to any to allow web_app field)
    (markup as any).inline_keyboard.unshift([{ text: '📱 Mini App Aç', web_app: { url: miniAppUrl } }]);
  }
  return await sendTelegramMessageWithMarkup(profile.chatId, text, markup);
}

async function registerGuest(profile: TelegramGuestProfile, deps: TelegramDependencies) {
  try {
    const alias = `${profile.firstName || 'Guest'} ${profile.lastName || ''}`.trim() || profile.telegramId;
    const identity = await deps.opacus.createIdentity(alias);
    profile.did = identity?.id || `did:op:${crypto.createHash('sha256').update(profile.chatId + Date.now()).digest('hex').slice(0, 20)}`;
  } catch (err) {
    console.warn('[Telegram] Opacus DID creation failed, using local stub DID', err);
    profile.did = `did:op:${crypto.createHash('sha256').update(profile.chatId + Date.now()).digest('hex').slice(0, 20)}`;
  }
  profile.loyaltyTier = 'Bronze';
  profile.loyaltyPoints = 100;
  profile.loyaltyHistory.push({ date: new Date().toISOString(), points: 100, reason: 'Welcome bonus' });
  profile.dialogState = 'idle';
  await updateGuestProfile(profile);
}

function buildCheckoutSummary(booking: TelegramGuestProfile['activeBooking']) {
  if (!booking) return 'Aktif rezervasyon bulunamadı.';
  return `📄 Fatura özeti:\nOtel: ${booking.hotelName}\nOda: ${booking.roomNumber}\nGiriş: ${booking.checkIn}\nÇıkış: ${booking.checkOut}\nGece başına: ${booking.pricePerNight}₺\nToplam: ${booking.totalPrice}₺`;
}

function getKeyToken(profile: TelegramGuestProfile) {
  if (!profile.currentStay) return null;
  const expiresIn = Math.max(0, Math.ceil((new Date(profile.currentStay.keyExpiresAt).getTime() - Date.now()) / 1000));
  return { token: profile.currentStay.digitalKey, expiresIn };
}

export async function handleTelegramUpdate(update: any, deps: TelegramDependencies) {
  const callback = update.callback_query;
  if (callback) {
    return await handleCallbackQuery(callback, deps);
  }

  const message = update.message || update.channel_post;
  if (!message) {
    return { ok: false, reason: 'no message payload' };
  }

  const chatId = String(message.chat?.id || message.from?.id || 'unknown');
  const language = sanitizeLanguage(String(message.from?.language_code || 'tr'));
  const profile = await getOrCreateGuestProfile(chatId, message.from, language);

  if ((message.photo || message.document) && profile.dialogState === 'awaitingCheckinPassportPhoto') {
    return await handleCheckinPhoto(profile, message, deps);
  }

  if (message.contact && profile.dialogState === 'awaitingRegistrationPhone') {
    profile.phoneNumber = message.contact.phone_number;
    profile.dialogState = 'awaitingRegistrationEmail';
    await updateGuestProfile(profile);
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'registrationAskEmail'));
  }

  const text = String(message.text || '').trim();
  const normalized = text.toLowerCase();
  const tokens = normalized.split(/\s+/);
  const cmd = (tokens[0] || '').split('@')[0];
  const args = tokens.slice(1);

  if (cmd === '/start') {
    if (!profile.did) {
      profile.dialogState = 'awaitingRegistrationName';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, t(profile.language, 'registrationAskName'));
    }
    await deps.opacus.logEvent('telegram_start', { chatId });
    return await sendMainMenu(profile);
  }

   if (profile.dialogState !== 'idle' && text) {
     if (text.startsWith('/')) {
       // Reset dialog state to allow command processing
       profile.dialogState = 'idle';
       profile.pendingFlow = undefined;
       await updateGuestProfile(profile);
     } else {
       return await continueDialog(profile, text, deps);
     }
   }

   switch (cmd) {
     case '/':
     case '/help':
       await deps.opacus.logEvent('telegram_help', { chatId });
       let helpText = t(profile.language, 'help');
       // Note: Mini App URL is now available via the web app button in the main menu
       return await sendTelegramMessage(profile.chatId, helpText);
     case '/reserve':
       return await handleReserveCommand(profile, args, deps, text);
    case '/checkin':
      return await handleCheckinCommand(profile, args, deps);
    case '/checkout':
      return await handleCheckoutCommand(profile, args, deps);
    case '/key':
      return await handleKeyCommand(profile, args, deps);
    case '/room':
      return await handleRoomCommand(profile, args, deps);
    case '/concierge':
      return await handleConciergeCommand(profile, args, deps, text);
    case '/service':
      return await handleServiceCommand(profile, args, deps);
    case '/spa':
      return await handleSpaCommand(profile, args, deps);
    case '/restaurant':
      return await handleRestaurantCommand(profile, args, deps);
    case '/activities':
      return await handleActivitiesCommand(profile, args, deps);
    case '/transfer':
      return await handleTransferCommand(profile, args, deps);
    case '/invoice':
      return await handleInvoiceCommand(profile, args, deps);
    case '/loyalty':
      return await handleLoyaltyCommand(profile, args, deps);
    case '/upgrade':
      return await handleUpgradeCommand(profile, args, deps);
    case '/lateout':
      return await handleLateoutCommand(profile, args, deps);
    case '/plan':
      return await handlePlanCommand(profile, args, deps);
    case '/settings':
      return await handleSettingsCommand(profile, args, deps);
    case '/discover':
      return await handleDiscoverCommand(profile, args, deps);
    default:
      return await handleNaturalLanguage(profile, text, deps);
  }
}

async function handleCallbackQuery(callback: any, deps: TelegramDependencies) {
  const chatId = String(callback.message?.chat?.id || callback.from?.id || 'unknown');
  const profile = await getOrCreateGuestProfile(chatId, callback.from, sanitizeLanguage(String(callback.from?.language_code || 'tr')));
  const data = String(callback.data || '');

  await answerCallbackQuery(callback.id, 'Seçiminiz alındı.');

  if (data.startsWith('cmd:')) {
    const action = data.split(':')[1];
    switch (action) {
      case 'reservations':
        return await handleReserveCommand(profile, [], deps, '/reserve');
      case 'key':
        return await handleKeyCommand(profile, [], deps);
      case 'concierge':
        return await handleConciergeCommand(profile, [], deps, 'Concierge');
      case 'service':
        return await handleServiceCommand(profile, [], deps);
      case 'loyalty':
        return await handleLoyaltyCommand(profile, [], deps);
      case 'invoice':
        return await handleInvoiceCommand(profile, [], deps);
      case 'discover':
        return await handleDiscoverCommand(profile, [], deps);
      case 'settings':
        return await handleSettingsCommand(profile, [], deps);
      case 'guest':
        return await sendMainMenu(profile);
      default:
        return await sendTelegramMessage(profile.chatId, t(profile.language, 'unknown'));
    }
  }

  if (data.startsWith('checkin:')) {
    const sub = data.split(':')[1];
    return await handleCheckinChoice(profile, sub, deps);
  }

  if (data.startsWith('room:')) {
    const parts = data.split(':');
    const action = parts[1];
    const value = parts[2];
    if (action === 'temp') return await handleRoomCommand(profile, ['temp', value], deps);
    if (action === 'lights') return await handleRoomCommand(profile, ['lights'], deps);
    if (action === 'clean') return await handleRoomCommand(profile, ['clean'], deps);
    if (action === 'dnd') return await handleRoomCommand(profile, ['dnd'], deps);
  }

  return await sendTelegramMessage(profile.chatId, t(profile.language, 'unknown'));
}

async function continueDialog(profile: TelegramGuestProfile, text: string, deps: TelegramDependencies) {
  if (profile.dialogState === 'awaitingCheckinPassportPhoto' && profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinAskPassportPhoto'));
  }
  switch (profile.dialogState) {
    case 'awaitingRegistrationName':
      profile.firstName = text.split(' ')[0] || profile.firstName;
      profile.lastName = text.split(' ').slice(1).join(' ') || profile.lastName;
      profile.dialogState = 'awaitingRegistrationEmail';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, t(profile.language, 'registrationAskEmail'));
    case 'awaitingRegistrationEmail':
      profile.email = text;
      await registerGuest(profile, deps);
      return await sendTelegramMessage(profile.chatId, t(profile.language, 'registrationComplete', profile.did));
    case 'reserve_city':
      profile.pendingFlow = { city: text.trim() };
      profile.dialogState = 'reserve_checkin';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, 'Giriş tarihi girin (YYYY-AA-GG):');
    case 'reserve_checkin':
      profile.pendingFlow = { ...profile.pendingFlow, checkIn: text.trim() };
      profile.dialogState = 'reserve_checkout';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, 'Çıkış tarihi girin (YYYY-AA-GG):');
    case 'reserve_checkout':
      profile.pendingFlow = { ...profile.pendingFlow, checkOut: text.trim() };
      profile.dialogState = 'reserve_guests';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, 'Kaç kişi konaklayacak?');
    case 'reserve_guests':
      profile.pendingFlow = { ...profile.pendingFlow, numberOfGuests: Number(text.trim()) || 1 };
      profile.dialogState = 'reserve_room_type';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, 'Hangi oda tipini istersiniz? (standard/deluxe/suite)');
    case 'reserve_room_type':
      profile.pendingFlow = { ...profile.pendingFlow, roomType: text.trim().toLowerCase() || 'deluxe' };
      profile.dialogState = 'reserve_filters';
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, 'Filtreler seçin: [spa] [deniz] [evcil] [bütçe] (virgülle ayırın)');
    case 'reserve_filters':
      profile.pendingFlow = { ...profile.pendingFlow, filters: text.split(/[,;]/).map((item:string) => item.trim()) };
      profile.dialogState = 'reserve_confirm';
      await updateGuestProfile(profile);
      const summary = `Rezervasyon özeti:\nŞehir/Bölge: ${profile.pendingFlow.city}\nGiriş: ${profile.pendingFlow.checkIn}\nÇıkış: ${profile.pendingFlow.checkOut}\nKişi sayısı: ${profile.pendingFlow.numberOfGuests}\nOda: ${profile.pendingFlow.roomType}\nFiltreler: ${(profile.pendingFlow.filters || []).join(', ')}`;
      return await sendTelegramMessage(profile.chatId, `${summary}\n\nOnaylıyorsanız "onayla" yazın.`);
    case 'reserve_confirm':
      if (text.toLowerCase() === 'onayla' || text.toLowerCase() === 'evet') {
        const hotels = searchHotels({ query: profile.pendingFlow?.city || '', lat: null, lng: null, radiusKm: 120 });
        const hotel = hotels[0] || { id: 'hotel-001', name: 'Sapphire Beach Resort' };
        const booking = await deps.bookingAgent.processBooking({
          guestId: profile.telegramId,
          hotelId: hotel.id,
          checkIn: profile.pendingFlow.checkIn,
          checkOut: profile.pendingFlow.checkOut,
          roomType: profile.pendingFlow.roomType,
          numberOfGuests: profile.pendingFlow.numberOfGuests,
        });
        profile.activeBooking = {
          bookingId: booking.bookingId,
          hotelId: booking.hotelId,
          hotelName: hotel.name,
          roomNumber: booking.roomNumber,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          pricePerNight: booking.pricePerNight,
          totalPrice: booking.totalPrice,
          status: 'confirmed',
        };
        profile.dialogState = 'idle';
        profile.pendingFlow = undefined;
        await updateGuestProfile(profile);
        await deps.opacus.logEvent('telegram_reservation_confirmed', { chatId: profile.chatId, bookingId: booking.bookingId });
        return await sendTelegramMessage(profile.chatId, `✅ Rezervasyonunuz onaylandı!\nRezervasyon ID: ${booking.bookingId}\nOtel: ${hotel.name}\nOda: ${booking.roomNumber}`);
      }
      return await sendTelegramMessage(profile.chatId, 'Rezervasyon onaylanmadı. /reserve ile yeniden başlayabilirsiniz.');
    case 'awaitingNPS':
      const score = Number(text.trim());
      if (score >= 1 && score <= 5) {
        profile.dialogState = 'idle';
        await updateGuestProfile(profile);
        await deps.opacus.logEvent('telegram_nps', { chatId: profile.chatId, score });
        return await sendTelegramMessage(profile.chatId, `Teşekkürler! ${score} yıldızlı değerlendirmeyi aldık.`);
      }
      return await sendTelegramMessage(profile.chatId, 'Lütfen 1-5 arasında bir puan gönderin.');
    default:
      break;
  }
  return await sendTelegramMessage(profile.chatId, t(profile.language, 'unknown'));
}

async function handleReserveCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies, text: string) {
  if (!profile.did) {
    profile.dialogState = 'awaitingRegistrationName';
    await updateGuestProfile(profile);
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'registrationAskName'));
  }

  if (args.length > 0 && /^\d+$/.test(args[0])) {
    const selection = Number(args[0]) - 1;
    const results = searchHotels({ query: profile.pendingFlow?.city || '', lat: null, lng: null, radiusKm: 120 });
    if (results[selection]) {
      const hotel = results[selection];
      const booking = await deps.bookingAgent.processBooking({
        guestId: profile.telegramId,
        hotelId: hotel.id,
        checkIn: new Date().toISOString().split('T')[0],
        checkOut: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        roomType: 'deluxe',
        numberOfGuests: 2,
      });
      profile.activeBooking = {
        bookingId: booking.bookingId,
        hotelId: hotel.id,
        hotelName: hotel.name,
        roomNumber: booking.roomNumber,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        pricePerNight: booking.pricePerNight,
        totalPrice: booking.totalPrice,
        status: 'confirmed',
      };
      await updateGuestProfile(profile);
      await deps.opacus.logEvent('telegram_reserve_quick', { chatId: profile.chatId, bookingId: booking.bookingId });
      return await sendTelegramMessage(profile.chatId, `✅ Rezervasyonunuz alındı!\nID: ${booking.bookingId}\nOtel: ${hotel.name}\nOda: ${booking.roomNumber}`);
    }
    return await sendTelegramMessage(profile.chatId, 'Seçim geçersiz veya otel bulunamadı. Lütfen şehir girip tekrar deneyin.');
  }

  profile.dialogState = 'reserve_city';
  profile.pendingFlow = undefined;
  await updateGuestProfile(profile);
  if (args.length) {
    const query = args.join(' ');
    const hotels = searchHotels({ query, lat: null, lng: null, radiusKm: 120 });
    const hotelList = formatHotelList(hotels);
    return await sendTelegramMessage(profile.chatId, `🔎 ${query} için bulunan oteller:\n\n${hotelList}\n\nRezervasyon yapmak için /reserve <otel numarası> yazabilirsiniz.`);
  }

  return await sendTelegramMessage(profile.chatId, 'Hangi şehir veya bölge için rezervasyon yapmak istersiniz?');
}

async function handleCheckinCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'noBooking'));
  }
  if (!profile.did) {
    return await sendTelegramMessage(profile.chatId, 'Lütfen önce /start ile kaydolun.');
  }
  if (profile.activeBooking.status === 'checked_in') {
    return await sendTelegramMessage(profile.chatId, 'Zaten check-in yaptınız. Keyifli konaklamalar!');
  }
  if (profile.dialogState === 'awaitingCheckinPassportPhoto') {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinAskPassportPhoto'));
  }
  if (profile.currentStay?.digitalKey && profile.activeBooking.status === 'ready') {
    return await finalizeCheckin(profile, deps);
  }

  profile.dialogState = 'awaitingCheckinPassportPhoto';
  await updateGuestProfile(profile);
  return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinAskPassportPhoto'));
}

async function handleCheckinChoice(profile: TelegramGuestProfile, choice: string, deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'noBooking'));
  }

  profile.dialogState = 'awaitingCheckinPassportPhoto';
  await updateGuestProfile(profile);
  return await sendTelegramMessage(profile.chatId, t(profile.language, 'checkinAskPassportPhoto'));
}

async function handleCheckoutCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking || profile.activeBooking.status !== 'checked_in') {
    return await sendTelegramMessage(profile.chatId, 'Aktif bir konaklama bulunamadı veya check-in yapılmadı.');
  }

  if (args[0] === 'confirm' || args[0] === 'onayla') {
    profile.activeBooking.status = 'checked_out';
    profile.currentStay = undefined;
    profile.loyaltyPoints += 50;
    profile.loyaltyHistory.push({ date: new Date().toISOString(), points: 50, reason: 'Checkout bonus' });
    profile.dialogState = 'awaitingNPS';
    await updateGuestProfile(profile);
    await deps.opacus.logEvent('telegram_checkout', { chatId: profile.chatId, bookingId: profile.activeBooking.bookingId });
    return await sendTelegramMessage(profile.chatId, `✅ Check-out tamamlandı. Toplam ödeme alındı.\nSadakat puanınız ${profile.loyaltyPoints} oldu.\nLütfen 1-5 arasında NPS puanınızı paylaşın.`);
  }

  return await sendTelegramMessage(profile.chatId, `${buildCheckoutSummary(profile.activeBooking)}\n\nFaturayı onaylamak için /checkout confirm yazın.`);
}

async function handleKeyCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking || profile.activeBooking.status !== 'checked_in') {
    return await sendTelegramMessage(profile.chatId, 'Check-in yapılmış bir rezervasyonunuz yok.');
  }
  if (args[0] === 'refresh') {
    const key = `KEY-${Date.now()}`;
    profile.currentStay = { digitalKey: key, keyExpiresAt: new Date(Date.now() + 60 * 1000).toISOString() };
    await updateGuestProfile(profile);
    return await sendTelegramMessage(profile.chatId, `🔄 Yeni anahtar üretildi. 60 saniye içinde kullanılmalıdır.\nAnahtar: ${key}`);
  }
  const tokenInfo = getKeyToken(profile);
  if (!tokenInfo) {
    return await sendTelegramMessage(profile.chatId, 'Anahtar henüz oluşturulmadı. Check-in yaptıktan sonra /key kullanın.');
  }
  return await sendTelegramMessage(profile.chatId, `🔑 Dijital anahtarınız: ${tokenInfo.token}\nGeçerlilik: ${tokenInfo.expiresIn} saniye\nNFC ile açmak için anahtar tokenini kapı terminaline gösterin.`);
}

async function handleRoomCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking || profile.activeBooking.status !== 'checked_in') {
    return await sendTelegramMessage(profile.chatId, 'Aktif bir konaklama olmalı.');
  }
  const roomId = `room-${profile.activeBooking.roomNumber}`;
  if (!args.length) {
    const markup = {
      inline_keyboard: [
        [{ text: '🌡 Klima 22°C', callback_data: 'room:temp:22' }, { text: '💡 Işıkları Aç/Kapa', callback_data: 'room:lights' }],
        [{ text: '🛌 Temizlik', callback_data: 'room:clean' }, { text: '🔕 Rahatsız Etme', callback_data: 'room:dnd' }]
      ]
    };
    return await sendTelegramMessageWithMarkup(profile.chatId, 'Oda kontrol paneli açık. Aşağıdaki seçeneklerden birini kullanabilirsiniz.', markup);
  }

  const action = args[0];
  if (action === 'dnd') {
    const result = await deps.iotAgent.controlDevice({ roomId, hotelId: profile.activeBooking.hotelId, deviceType: 'dnd', action: 'activate', guestId: profile.telegramId });
    return await sendTelegramMessage(profile.chatId, result.message);
  }
  if (action === 'temp' && args[1]) {
    const value = Number(args[1]);
    const result = await deps.iotAgent.controlDevice({ roomId, hotelId: profile.activeBooking.hotelId, deviceType: 'climate', action: 'setTemp', value, guestId: profile.telegramId });
    return await sendTelegramMessage(profile.chatId, result.message);
  }
  if (action === 'clean') {
    const ticket = await deps.maintenanceAgent.createTicket(roomId, profile.activeBooking.hotelId, { type: 'other', description: 'Oda temizliği talebi' });
    return await sendTelegramMessage(profile.chatId, `✅ Temizlik talebi oluşturuldu. Ticket ID: ${ticket.ticketId}`);
  }
  return await sendTelegramMessage(profile.chatId, 'Oda kontrolü için /room temp 22, /room dnd, /room clean gibi komutlar kullanabilirsiniz.');
}

async function handleConciergeCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies, originalText: string) {
  const content = args.length ? args.join(' ') : originalText.replace('/concierge', '').trim() || 'Merhaba concierge';
  const type = inferConciergeType(content);
  const requestId = `concierge-${Date.now()}`;

  try {
    const aiResponse = await generateOpacusConciergeResponse(profile, deps, content, type);
    if (aiResponse) {
      await deps.opacus.logEvent('telegram_concierge', { chatId: profile.chatId, type, requestId, source: 'opacus' });
      return await sendTelegramMessage(profile.chatId, aiResponse);
    }
  } catch (err: any) {
    console.warn('[Telegram] Opacus concierge compute failed:', err?.message || err);
  }

  const response = await deps.concierge.processRequest({
    requestId,
    guestId: profile.telegramId,
    hotelId: profile.activeBooking?.hotelId || 'hotel-001',
    type,
    content,
    requestedAt: new Date(),
    budget: textIncludesBudget(originalText) ? 200 : undefined,
    status: 'pending',
  });
  await deps.opacus.logEvent('telegram_concierge', { chatId: profile.chatId, type, requestId, source: 'fallback' });
  return await sendTelegramMessage(profile.chatId, `🤖 Concierge önerileri:\n- ${response.recommendations.join('\n- ')}\n\nTahmini fiyat: ${response.suggestedPrice}₺`);
}

async function generateOpacusConciergeResponse(profile: TelegramGuestProfile, deps: TelegramDependencies, message: string, type: string) {
  const hotelName = profile.activeBooking?.hotelName || 'hoteliniz';
  const guestName = profile.firstName || 'Misafir';
  const prompt = `You are a luxury hotel concierge assistant for ${hotelName}. The guest named ${guestName} says: "${message}". The request type is ${type}. Provide a warm, personalized Turkish response that confirms the spa appointment request, suggests available times, and explains the next step. Keep it concise and action-oriented.`;

  const computeResponse = await deps.opacus.executeComputeTask({
    type: 'concierge_reasoning',
    prompt,
    model: 'gpt-4-turbo',
    temperature: 0.7,
    maxTokens: 150,
  });

  if (computeResponse.ok && !computeResponse.stub && computeResponse.result) {
    return computeResponse.result;
  }
  return null;
}

function textIncludesBudget(text: string) {
  return /bütçe|budget/.test(text.toLowerCase());
}

function inferConciergeType(text: string) {
  const lower = text.toLowerCase();
  if (/(spa|wellness|masaj)/.test(lower)) return 'spa';
  if (/(restoran|yemek|dışarı|kafe)/.test(lower)) return 'dining';
  if (/(aktivite|tur|gezi|plaj|macera|kültür|gece)/.test(lower)) return 'activity';
  if (/(transfer|havalimanı|taksi|taxi|airport)/.test(lower)) return 'transport';
  if (/(servis|oda servisi|havlu|su|temizlik)/.test(lower)) return 'roomservice';
  if (/(şikayet|problem|complaint|kötü)/.test(lower)) return 'special';
  return 'special';
}

async function handleServiceCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  const item = args[0] || '';
  const menu = `🛎️ Oda servisi menüsü:\n- /service towel\n- /service water\n- /service minibar\n- /service cleaning`;
  if (!item) return await sendTelegramMessage(profile.chatId, menu);
  const serviceMap: Record<string, string> = {
    towel: 'Havlu talebiniz alındı.',
    water: 'Su talebiniz alındı ve kısa süre içinde teslim edilecek.',
    minibar: 'Minibar yenileme talebiniz alındı.',
    cleaning: 'Oda temizliği talebiniz alındı.',
  };
  const message = serviceMap[item] || 'Bu hizmet listede yok. Lütfen menüden seçim yapın.';
  if (item in serviceMap) {
    await deps.opacus.logEvent('telegram_service', { chatId: profile.chatId, item });
  }
  return await sendTelegramMessage(profile.chatId, message);
}

async function handleSpaCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, t(profile.language, 'noBooking'));
  }

  const action = args[0] ? args[0].toLowerCase() : 'info';
  const content = args.length > 0 ? args.join(' ') : 'Spa randevusu almak istiyorum.';

  if (action === 'cancel') {
    await deps.opacus.logEvent('telegram_spa_cancel', { chatId: profile.chatId });
    return await sendTelegramMessage(profile.chatId, 'Spa rezervasyonunuz iptal edildi.');
  }

  try {
    const response = await generateOpacusConciergeResponse(profile, deps, content, 'spa');
    if (response) {
      await deps.opacus.logEvent('telegram_spa_book', { chatId: profile.chatId, method: 'opacus' });
      return await sendTelegramMessage(profile.chatId, response);
    }
  } catch (err: any) {
    console.warn('[Telegram] Opacus spa compute failed:', err?.message || err);
  }

  if (action === 'book') {
    await deps.opacus.logEvent('telegram_spa_book', { chatId: profile.chatId });
    return await sendTelegramMessage(profile.chatId, 'Spa rezervasyonunuz alındı. 30 dakika önce hatırlatma gönderilecektir.');
  }

  return await sendTelegramMessage(profile.chatId, 'Spa hizmetleri:\n1) Premium Masaj\n2) Yüz Bakımı\n3) Yoga Seansı\nRezervasyon için /spa book yazın.');
}

async function handleRestaurantCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  const restaurants = [
    '🍤 Deniz Ürünleri Restoranı - 4.8/5',
    '🥙 Türk Mutfağı Lokantası - 4.7/5',
    '🍣 Asya Fusion - 4.6/5',
  ];
  if (args[0] === 'book') {
    await deps.opacus.logEvent('telegram_restaurant_book', { chatId: profile.chatId });
    return await sendTelegramMessage(profile.chatId, 'Restoran rezervasyonunuz tamamlandı. Konum ve saat detayları 15 dk içinde gönderilecek.');
  }
  return await sendTelegramMessage(profile.chatId, `Restoran önerileri:\n${restaurants.join('\n')}\nRezervasyon için /restaurant book yazabilirsiniz.`);
}

async function handleActivitiesCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  const activities = [
    '🏄 Surf dersi (2 saat) - 750₺',
    '🚤 Tekne turu - 550₺',
    '🏛️ Kültür turu - 420₺',
  ];
  return await sendTelegramMessage(profile.chatId, `Aktiviteler:\n${activities.join('\n')}\nRezervasyon için /plan yazabilirsiniz.`);
}

async function handleTransferCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, 'Öncelikle bir rezervasyon yapmalısınız.');
  }
  const type = args[0];
  const hotelLocation = { lat: 36.8841, lng: 30.7056 };
  const airportLocation = { lat: 36.8980, lng: 30.8000 };
  if (type === 'airport') {
    const transfer = await deps.transferAgent.bookTransfer({
      guestId: profile.telegramId,
      hotelId: profile.activeBooking.hotelId,
      fromLocation: hotelLocation,
      toLocation: airportLocation,
      pax: Number(args[1]) || 2,
      transferType: 'airport',
    });
    return await sendTelegramMessage(profile.chatId, `🚖 Transferiniz onaylandı.\nFiyat: ${transfer.price}₺\nAraç: ${transfer.vehicle}\nETA: ${transfer.estimatedTime} dakika`);
  }
  if (type === 'hotel') {
    const transfer = await deps.transferAgent.bookTransfer({
      guestId: profile.telegramId,
      hotelId: profile.activeBooking.hotelId,
      fromLocation: airportLocation,
      toLocation: hotelLocation,
      pax: Number(args[1]) || 2,
      transferType: 'airport',
    });
    return await sendTelegramMessage(profile.chatId, `🚖 Transferiniz alındı.\nFiyat: ${transfer.price}₺\nAraç: ${transfer.vehicle}`);
  }
  return await sendTelegramMessage(profile.chatId, 'Transfer talebi için /transfer airport veya /transfer hotel kullanabilirsiniz.');
}

async function handleInvoiceCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (args[0] === 'history') {
    return await sendTelegramMessage(profile.chatId, 'Geçmiş faturalarınız: 2026-05-01, 2026-04-21, 2026-03-18');
  }
  if (args[0] === 'pdf') {
    return await sendTelegramMessage(profile.chatId, 'PDF raporu hazırlanmaktadır: [PDF İndir](https://example.com/invoice.pdf)');
  }
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, 'Aktif bir fatura bulunamadı.');
  }
  return await sendTelegramMessage(profile.chatId, buildCheckoutSummary(profile.activeBooking));
}

async function handleLoyaltyCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (args[0] === 'redeem') {
    const points = Number(args[1] || 100);
    const result = await deps.loyaltyAgent.redeemPoints(profile.telegramId, points);
    if (result.success) {
      profile.loyaltyPoints -= points;
      profile.loyaltyHistory.push({ date: new Date().toISOString(), points: -points, reason: 'Redeem' });
      await updateGuestProfile(profile);
      return await sendTelegramMessage(profile.chatId, `✅ ${points} puan kullandınız. Kalan: ${profile.loyaltyPoints} puan.`);
    }
    return await sendTelegramMessage(profile.chatId, 'Yeterli puanınız yok.');
  }
  if (args[0] === 'offers') {
    const offers = await deps.loyaltyAgent.getSpecialOffers(profile.telegramId);
    return await sendTelegramMessage(profile.chatId, `Aktif teklifler:\n${offers.join('\n')}`);
  }
  if (args[0] === 'history') {
    return await sendTelegramMessage(profile.chatId, `Puan geçmişiniz:\n${profile.loyaltyHistory.map((h) => `${h.date.split('T')[0]}: ${h.points} (${h.reason})`).join('\n')}`);
  }
  return await sendTelegramMessage(profile.chatId, `Sadakat durumu:\nPuan: ${profile.loyaltyPoints}\nTier: ${profile.loyaltyTier}\nSonraki seviye için gereken: ${Math.max(0, 1000 - profile.loyaltyPoints)} puan`);
}

async function handleUpgradeCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, 'Aktif rezervasyon bulunamadı.');
  }
  return await sendTelegramMessage(profile.chatId, 'Mevcut oda tipinizde yükseltme seçenekleri:\n- Deluxe → Suite +200₺\n- Standart → Deluxe +120₺\nPuan ile ücretsiz yükseltme için /upgrade kullanabilirsiniz.');
}

async function handleLateoutCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  if (!profile.activeBooking) {
    return await sendTelegramMessage(profile.chatId, 'Aktif rezervasyon bulunamadı.');
  }
  const available = Math.random() > 0.4;
  if (!available) {
    return await sendTelegramMessage(profile.chatId, 'Üzgünüz, geç çıkış şu anda müsait değil.');
  }
  return await sendTelegramMessage(profile.chatId, 'Geç çıkış için müsaitlik var. Saat 14:00 kadar ek 150₺ ücretle onaylayabilirsiniz.');
}

async function handlePlanCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  return await sendTelegramMessage(profile.chatId, 'Bugün için önerilen program:\n1) Sabah kahvaltı + plaj\n2) Öğle yemeği Beach Bar\n3) Akşam kültür turu + akşam yemeği\nToplam maliyet: 1200₺');
}

async function handleSettingsCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  return await sendTelegramMessage(profile.chatId, 'Ayarlar:\n- Dil değiştir\n- Bildirimler\n- Oda tercihleri\n- Gizlilik\n- Ödeme yöntemi\nŞu anda sadece okuma modunda destekleniyor.');
}

async function handleDiscoverCommand(profile: TelegramGuestProfile, args: string[], deps: TelegramDependencies) {
  const query = args.join(' ') || 'Antalya';
  const hotels = searchHotels({ query, lat: null, lng: null, radiusKm: 120 });
  return await sendTelegramMessage(profile.chatId, formatHotelList(hotels));
}

async function handleNaturalLanguage(profile: TelegramGuestProfile, text: string, deps: TelegramDependencies) {
  const lower = text.toLowerCase();
  if (/(havlu|getirin|towel)/.test(lower)) return await handleServiceCommand(profile, ['towel'], deps);
  if (/(su|water)/.test(lower)) return await handleServiceCommand(profile, ['water'], deps);
  if (/(klima|temp|sıcaklık)/.test(lower)) return await handleRoomCommand(profile, ['temp', '22'], deps);
  if (/(geç çıkış|late checkout|lateout)/.test(lower)) return await handleLateoutCommand(profile, [], deps);
  if (/(wifi|internet|şifre)/.test(lower)) return await sendTelegramMessage(profile.chatId, 'WiFi şifresi: OTELAI-2026');
  if (/(teşekkür|thanks|thank)/.test(lower)) return await sendTelegramMessage(profile.chatId, 'Memnun kaldığınıza sevindik! Her zaman bekleriz.');
  return await handleConciergeCommand(profile, [], deps, text);
}
