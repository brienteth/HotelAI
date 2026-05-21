import fs from 'fs';
import path from 'path';

export type BookingStatus = 'confirmed' | 'ready' | 'checked_in' | 'checked_out' | 'cancelled';
export type ConciergeRequestStatus = 'pending' | 'answered' | 'completed' | 'failed';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface LoyaltyHistoryItem {
  date: string;
  points: number;
  reason: string;
}

export interface DigitalKeyRecord {
  digitalKey: string;
  keyExpiresAt: string;
}

export interface BookingSummary {
  bookingId: string;
  hotelId: string;
  hotelName: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  pricePerNight: number;
  totalPrice: number;
  status: BookingStatus;
}

export interface GuestProfile {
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
  loyaltyHistory: LoyaltyHistoryItem[];
  activeBooking?: BookingSummary;
  currentStay?: DigitalKeyRecord;
  dialogState: string;
  pendingFlow?: any;
  createdAt: string;
  updatedAt: string;
}

export interface GuestState {
  guestId: string;
  hotelId: string;
  roomId: string;
  name: string;
  email: string;
  identityNumber: string;
  paymentAmount: number;
  paymentCurrency: string;
  paymentId: string;
  registered: boolean;
  paymentDone: boolean;
  receptionConfirmed: boolean;
  roomReady: boolean;
  receptionConfirmedAt?: string;
  qrCode: string;
  did: string;
  wallet: {
    did: string;
    balance: number;
    currency: string;
    address: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BookingRecord extends BookingSummary {
  guestId: string;
  reservedAt: string;
  preferences?: Record<string, any>;
}

export interface PreArrivalRecord {
  guestId: string;
  name: string;
  passport: any;
  zkProof: any;
  roomAssigned: string;
  digitalKeyGenerated: string;
  paymentVerified: boolean;
  checkInDate: string;
  status: 'pending' | 'ready' | 'failed';
  processedAt: string;
}

export interface ConciergeRequest {
  requestId: string;
  guestId: string;
  hotelId: string;
  type: string;
  content: string;
  response?: string;
  suggestedPrice?: number;
  status: ConciergeRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  paymentId: string;
  guestId?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface StaffMappingValue {
  staffBotToken: string;
  hotelName?: string;
  city?: string;
  totalRooms?: number;
  registeredAt?: string;
}

export interface StaffMapping {
  [hotelId: string]: StaffMappingValue;
}

interface StorageFiles {
  guestProfiles: string;
  guestStates: string;
  bookings: string;
  preArrivals: string;
  conciergeRequests: string;
  payments: string;
  staffMappings: string;
}

export class Database {
  private dataDir: string;
  private files: StorageFiles = {
    guestProfiles: 'telegram-guests.json',
    guestStates: 'guest-states.json',
    bookings: 'bookings.json',
    preArrivals: 'pre-arrivals.json',
    conciergeRequests: 'concierge-requests.json',
    payments: 'payments.json',
    staffMappings: 'hotels-staff.json',
  };

  constructor(dataDir?: string) {
    this.dataDir = dataDir || path.join(__dirname, '..', 'data');
    this.init();
  }

  init() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    Object.values(this.files).forEach((fileName) => {
      const filePath = this.filePath(fileName);
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify({}, null, 2), 'utf8');
      }
    });
  }

  private filePath(fileName: string) {
    return path.join(this.dataDir, fileName);
  }

  private async loadFile<T>(fileName: string, defaultValue: T): Promise<T> {
    const filePath = this.filePath(fileName);
    try {
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2), 'utf8');
        return defaultValue;
      }
      const raw = await fs.promises.readFile(filePath, 'utf8');
      return raw.trim() ? (JSON.parse(raw) as T) : defaultValue;
    } catch (err) {
      console.error(`[Database] Failed to load ${fileName}:`, err);
      return defaultValue;
    }
  }

  private async saveFile<T>(fileName: string, data: T) {
    const filePath = this.filePath(fileName);
    await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  async getGuestProfile(chatId: string): Promise<GuestProfile | undefined> {
    const profiles = await this.loadFile<Record<string, GuestProfile>>(this.files.guestProfiles, {});
    return profiles[chatId];
  }

  async saveGuestProfile(profile: GuestProfile) {
    const profiles = await this.loadFile<Record<string, GuestProfile>>(this.files.guestProfiles, {});
    profile.updatedAt = new Date().toISOString();
    profiles[profile.chatId] = profile;
    await this.saveFile(this.files.guestProfiles, profiles);
  }

  async getGuestState(guestId: string): Promise<GuestState | undefined> {
    const states = await this.loadFile<Record<string, GuestState>>(this.files.guestStates, {});
    return states[guestId];
  }

  async saveGuestState(state: GuestState) {
    const states = await this.loadFile<Record<string, GuestState>>(this.files.guestStates, {});
    state.updatedAt = new Date().toISOString();
    states[state.guestId] = state;
    await this.saveFile(this.files.guestStates, states);
  }

  async listGuestStates(): Promise<Record<string, GuestState>> {
    return this.loadFile<Record<string, GuestState>>(this.files.guestStates, {});
  }

  async getBooking(bookingId: string): Promise<BookingRecord | undefined> {
    const bookings = await this.loadFile<Record<string, BookingRecord>>(this.files.bookings, {});
    return bookings[bookingId];
  }

  async saveBooking(booking: BookingRecord) {
    const bookings = await this.loadFile<Record<string, BookingRecord>>(this.files.bookings, {});
    bookings[booking.bookingId] = booking;
    await this.saveFile(this.files.bookings, bookings);
  }

  async getPreArrival(guestId: string): Promise<PreArrivalRecord | undefined> {
    const preArrivals = await this.loadFile<Record<string, PreArrivalRecord>>(this.files.preArrivals, {});
    return preArrivals[guestId];
  }

  async savePreArrival(record: PreArrivalRecord) {
    const preArrivals = await this.loadFile<Record<string, PreArrivalRecord>>(this.files.preArrivals, {});
    preArrivals[record.guestId] = record;
    await this.saveFile(this.files.preArrivals, preArrivals);
  }

  async saveConciergeRequest(request: ConciergeRequest) {
    const requests = await this.loadFile<Record<string, ConciergeRequest>>(this.files.conciergeRequests, {});
    request.updatedAt = new Date().toISOString();
    requests[request.requestId] = request;
    await this.saveFile(this.files.conciergeRequests, requests);
  }

  async listConciergeRequests(guestId?: string): Promise<ConciergeRequest[]> {
    const requests = await this.loadFile<Record<string, ConciergeRequest>>(this.files.conciergeRequests, {});
    const values = Object.values(requests);
    return guestId ? values.filter((item) => item.guestId === guestId) : values;
  }

  async savePayment(payment: PaymentRecord) {
    const payments = await this.loadFile<Record<string, PaymentRecord>>(this.files.payments, {});
    payment.updatedAt = new Date().toISOString();
    payments[payment.paymentId] = payment;
    await this.saveFile(this.files.payments, payments);
  }

  async getStaffMapping(): Promise<StaffMapping> {
    return this.loadFile<StaffMapping>(this.files.staffMappings, {});
  }

  async saveStaffMapping(mapping: StaffMapping) {
    await this.saveFile(this.files.staffMappings, mapping);
  }
}

export const db = new Database();
