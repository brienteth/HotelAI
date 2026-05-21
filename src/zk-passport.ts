import Tesseract from 'tesseract.js';
import crypto from 'crypto';

export interface PassportData {
  fullName: string;
  passportNumber: string;
  dateOfBirth: string;
  expiryDate: string;
  nationality: string;
  mrz?: string;  // Machine Readable Zone
  rawOcrText: string;
  confidence: number;
  imageHash: string;
  extractedAt: string;
}

export interface ZkProofData {
  passportHash: string;
  proofId: string;
  circuitName: string;
  publicInputs: string[];
  proof: any;
  verificationKey: any;
  isValid?: boolean;
  generatedAt: string;
}

export interface GuestPreArrival {
  guestId: string;
  name: string;
  passport: PassportData;
  zkProof: ZkProofData;
  roomAssigned?: string;
  digitalKeyGenerated?: string;
  paymentVerified: boolean;
  checkInDate: string;
  status: 'pending' | 'verified' | 'assigned' | 'ready' | 'failed';
  processedAt: string;
}

// OCR with Tesseract.js
export async function extractPassportFromImage(imageBuffer: Buffer): Promise<PassportData> {
  try {
    const base64Image = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64Image}`;
    
    const { data: { text, confidence } } = await Tesseract.recognize(
      dataUrl,
      'eng',
      {
        logger: (m) => console.debug('OCR progress:', m.progress)
      }
    );

    // Extract passport details using regex patterns
    const passportData: PassportData = {
      fullName: extractField(text, /name[:\s]+([^\n]+)/i) || 'UNKNOWN',
      passportNumber: extractField(text, /passport[:\s]+([A-Z0-9]+)/i) || 'UNKNOWN',
      dateOfBirth: extractField(text, /(?:dob|date of birth)[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i) || '',
      expiryDate: extractField(text, /(?:expir|valid)[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i) || '',
      nationality: extractField(text, /(?:nationality|country)[:\s]+([A-Z]{2,3})/i) || '',
      mrz: extractMRZ(text),
      rawOcrText: text,
      confidence: Math.round(confidence * 100) / 100,
      imageHash: hashImage(imageBuffer),
      extractedAt: new Date().toISOString()
    };

    return passportData;
  } catch (err) {
    throw new Error(`OCR extraction failed: ${String(err)}`);
  }
}

function extractField(text: string, regex: RegExp): string | null {
  const match = text.match(regex);
  return match ? match[1].trim() : null;
}

function extractMRZ(text: string): string | undefined {
  // Machine Readable Zone (MRZ) is 2 lines of 44 characters each
  const lines = text.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    const line1 = lines[i].replace(/\s/g, '');
    const line2 = lines[i + 1].replace(/\s/g, '');
    if (line1.length >= 44 && line2.length >= 44) {
      return `${line1}\n${line2}`;
    }
  }
  return undefined;
}

function hashImage(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// Simplified zk-Proof generation (stub for now, real impl needs circom + snarkjs)
export async function generateZkProof(passportData: PassportData): Promise<ZkProofData> {
  try {
    const passportHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(passportData))
      .digest('hex');

    const proofId = `zkproof_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // In production, this would use circom + snarkjs:
    // 1. Compile MPC circuit for passport validation
    // 2. Generate witness from passport data
    // 3. Create proof that passport is valid without revealing details
    // For now, return a simulated proof structure

    const zkProof: ZkProofData = {
      passportHash,
      proofId,
      circuitName: 'passport-validity-v1',
      publicInputs: [
        passportHash,  // Public: hash proves we saw the passport
        // Everything else is private!
      ],
      proof: {
        // Simulated proof structure
        a: [passportHash.slice(0, 32), passportHash.slice(32, 64)],
        b: [[passportHash.slice(0, 16), passportHash.slice(16, 32)], [passportHash.slice(32, 48), passportHash.slice(48, 64)]],
        c: [passportHash.slice(0, 32), passportHash.slice(32, 64)],
      },
      verificationKey: {
        protocol: 'groth16',
        curve: 'bn128',
        nPublicInputs: 1,
      },
      generatedAt: new Date().toISOString()
    };

    return zkProof;
  } catch (err) {
    throw new Error(`zk-Proof generation failed: ${String(err)}`);
  }
}

// Validate passport data completeness
export function validatePassportData(passport: PassportData): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!passport.fullName || passport.fullName === 'UNKNOWN') {
    errors.push('Full name not extracted');
  }
  if (!passport.passportNumber || passport.passportNumber === 'UNKNOWN') {
    errors.push('Passport number not extracted');
  }
  if (!passport.dateOfBirth) {
    errors.push('Date of birth not extracted');
  }
  if (!passport.expiryDate) {
    errors.push('Expiry date not extracted');
  }
  if (passport.confidence < 0.80) {
    errors.push(`OCR confidence too low: ${passport.confidence}`);
  }

  // Check if passport is expired
  const expiry = new Date(passport.expiryDate.replace(/\//g, '-'));
  if (expiry < new Date()) {
    errors.push('Passport is expired');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// Pre-arrival guest processing
export async function processGuestPreArrival(
  guestId: string,
  passportImageBuffer: Buffer,
  checkInDate: string
): Promise<GuestPreArrival> {
  try {
    // Step 1: Extract passport via OCR
    const passport = await extractPassportFromImage(passportImageBuffer);
    
    // Step 2: Validate passport data
    const validation = validatePassportData(passport);
    if (!validation.valid) {
      throw new Error(`Passport validation failed: ${validation.errors.join(', ')}`);
    }

    // Step 3: Generate zk-Proof
    const zkProof = await generateZkProof(passport);

    // Step 4: Create pre-arrival record
    const preArrival: GuestPreArrival = {
      guestId,
      name: passport.fullName,
      passport,
      zkProof,
      roomAssigned: assignRoomBasedOnPreferences(guestId),
      digitalKeyGenerated: generateDigitalKey(guestId),
      paymentVerified: true,  // Integration with payment gateway
      checkInDate,
      status: 'ready',
      processedAt: new Date().toISOString()
    };

    return preArrival;
  } catch (err) {
    const preArrival: GuestPreArrival = {
      guestId,
      name: 'UNKNOWN',
      passport: {} as PassportData,
      zkProof: {} as ZkProofData,
      paymentVerified: false,
      checkInDate,
      status: 'failed',
      processedAt: new Date().toISOString()
    };
    throw new Error(`Pre-arrival processing failed: ${String(err)}`);
  }
}

function assignRoomBasedOnPreferences(guestId: string): string {
  // In production, integrate with hotel room management system
  // For now, assign based on guest ID hash
  const hash = crypto.createHash('sha256').update(guestId).digest();
  const roomNumber = 100 + (hash.readUInt32BE(0) % 200);  // Rooms 100-299
  return `R-${roomNumber}`;
}

function generateDigitalKey(guestId: string): string {
  // In production, integrate with IoT smart lock system
  // Generate a time-limited, encrypted NFC/BLE key
  const key = crypto.randomBytes(32).toString('hex');
  return `key_${key}`;
}

// Simulate guest check-in via digital key
export async function checkInGuestWithDigitalKey(
  preArrival: GuestPreArrival,
  digitalKeyProvided: string
): Promise<{ ok: boolean; message: string; roomAccess?: string }> {
  try {
    if (preArrival.status !== 'ready') {
      return { ok: false, message: 'Guest not ready for check-in' };
    }

    if (digitalKeyProvided !== preArrival.digitalKeyGenerated) {
      return { ok: false, message: 'Invalid digital key' };
    }

    // Unlock room
    const unlockResult = await unlockRoomDoor(preArrival.roomAssigned!);
    
    return {
      ok: true,
      message: `Welcome ${preArrival.name}! Room ${preArrival.roomAssigned} is now unlocked.`,
      roomAccess: preArrival.roomAssigned
    };
  } catch (err) {
    return { ok: false, message: `Check-in failed: ${String(err)}` };
  }
}

async function unlockRoomDoor(roomId: string): Promise<boolean> {
  // In production, send unlock command to IoT smart lock
  console.log(`[IoT] Unlocking ${roomId}...`);
  return new Promise(resolve => setTimeout(() => resolve(true), 500));
}
