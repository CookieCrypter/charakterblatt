/**
 * Passwort für den SL-Bereich. Gespeichert wird nur ein gesalzener PBKDF2-Wert in der Room-Metadata.
 * Das ist eine Sperre im Client: sie hält Mitspieler vom SL-Bereich fern, ersetzt aber keine Rechteprüfung auf einem Server.
 */
const ITERATIONS = 100_000;
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => new Uint8Array(s.match(/../g)!.map((b) => parseInt(b, 16)));

export const LOCK_MIN_LENGTH = 4;

/**
 * Standardpasswort des SL-Bereichs als gesalzener PBKDF2-Wert. Es gilt, solange im Raum kein eigenes gesetzt ist.
 * In Tests leer, damit sie ohne Passwort laufen. Das Passwort selbst steht nirgends im Repository.
 */
export const DEFAULT_GM_LOCK: string = import.meta.env.MODE === 'test' ? '' : 'f384ff3a75683a3b01784be59e02576e:e5865ea3d9b364dd759e8f77f0a8766c9b755c70c0f1a70a986585e4d205ae7d';

/** Gültiger gespeicherter Wert (`salz:hash`) oder leer. */
export function sanitizeLock(raw: unknown): string {
  return typeof raw === 'string' && /^[0-9a-f]{32}:[0-9a-f]{64}$/.test(raw) ? raw : '';
}

async function derive(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: ITERATIONS }, key, 256);
  return hex(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${hex(salt)}:${await derive(password, salt)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const lock = sanitizeLock(stored);
  if (!lock) return false;
  const [salt, hash] = lock.split(':');
  return (await derive(password, unhex(salt))) === hash;
}
