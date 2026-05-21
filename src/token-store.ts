import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const STORE_DIR = path.join(__dirname, '..', 'secrets');
const STORE_FILE = path.join(STORE_DIR, 'hermes_tokens.json');

function ensureStore() {
  if (!fs.existsSync(STORE_DIR)) fs.mkdirSync(STORE_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) fs.writeFileSync(STORE_FILE, JSON.stringify({ tokens: [] }, null, 2));
}

function getKeyFromMaster(masterKey?: string) {
  const key = masterKey || process.env.OPACUS_API_KEY || '';
  // derive 32-byte key via sha256
  return crypto.createHash('sha256').update(String(key)).digest();
}

export function encryptToken(token: string, masterKey?: string) {
  const key = getKeyFromMaster(masterKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return { encrypted: encrypted.toString('base64'), iv: iv.toString('base64'), authTag: authTag.toString('base64') };
}

export function decryptToken(encryptedB64: string, ivB64: string, authTagB64: string, masterKey?: string) {
  const key = getKeyFromMaster(masterKey);
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(authTagB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(Buffer.from(encryptedB64, 'base64')), decipher.final()]);
  return decrypted.toString('utf8');
}

export function saveTokenRecord(botName: string, encrypted: string, iv: string, authTag: string) {
  ensureStore();
  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  const obj = JSON.parse(raw || '{"tokens":[]}');
  const id = `bot_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
  const record = { id, botName, encrypted, iv, authTag, createdAt: new Date().toISOString() };
  obj.tokens.push(record);
  fs.writeFileSync(STORE_FILE, JSON.stringify(obj, null, 2));
  return record;
}

export function getTokenRecordById(id: string) {
  ensureStore();
  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  const obj = JSON.parse(raw || '{"tokens":[]}');
  return obj.tokens.find((t: any) => t.id === id);
}

export function listTokenRecords() {
  ensureStore();
  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  const obj = JSON.parse(raw || '{"tokens":[]}');
  return obj.tokens;
}
