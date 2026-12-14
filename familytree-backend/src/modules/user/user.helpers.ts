import * as crypto from 'crypto';

/** A short list of very common passwords that are always refused. */
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop',
  'iloveyou1', 'abc12345', 'abcd1234', 'admin123', 'welcome1', 'welcome123', 'letmein1', 'monkey123',
  'football1', 'baseball1', 'sunshine1', 'princess1', 'india123', 'india@123', 'pass@123', 'password@123',
  'test1234', 'qwerty12', '1q2w3e4r', 'zaq12wsx', 'passw0rd', 'p@ssw0rd', 'familytree1', 'sharma123',
]);

/**
 * Turns user input into an E.164 number. Indian numbers (default +91) must be 10 digits starting 6–9.
 * Returns null when the number is not valid.
 */
export function normalisePhone(phone: string, countryCode = '+91'): string | null {
  if (typeof phone !== 'string') return null;
  let raw = phone.replace(/[\s\-().]/g, '');
  let code = (countryCode || '+91').replace(/[^\d+]/g, '');
  if (!code.startsWith('+')) code = `+${code}`;
  if (raw.startsWith('+')) {
    if (raw.startsWith('+91')) {
      code = '+91';
      raw = raw.slice(3);
    } else {
      return /^\+\d{8,15}$/.test(raw) ? raw : null;
    }
  }
  if (code === '+91') {
    if (raw.length === 11 && raw.startsWith('0')) raw = raw.slice(1);
    if (raw.length === 12 && raw.startsWith('91')) raw = raw.slice(2);
    return /^[6-9]\d{9}$/.test(raw) ? `+91${raw}` : null;
  }
  if (!/^\+\d{1,4}$/.test(code) || !/^\d{6,14}$/.test(raw)) return null;
  return `${code}${raw}`;
}

export type PasswordProblem = 'rules' | 'common' | null;

/** ≥ 8 characters, at least one letter and one number, not a common password. */
export function checkPassword(password: string): PasswordProblem {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return 'rules';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'rules';
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return 'common';
  return null;
}

export function generateOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/** Keyed hash so stored codes and tokens are useless if the database leaks. */
export function hashSecret(value: string, key: string): string {
  return crypto.createHmac('sha256', key).update(String(value)).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a || '');
  const bb = Buffer.from(b || '');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function isValidTimeZone(timeZone: string): boolean {
  if (typeof timeZone !== 'string' || !timeZone) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function normaliseName(name: string): string {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}

/** Masks a phone for display: +91 98xxx xx210 */
export function maskPhone(phone: string): string {
  if (!phone) return '';
  const last3 = phone.slice(-3);
  const start = phone.startsWith('+91') ? `+91 ${phone.slice(3, 5)}xxx xx` : `${phone.slice(0, 4)}…`;
  return `${start}${last3}`;
}
