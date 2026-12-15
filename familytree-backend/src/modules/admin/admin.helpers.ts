import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import config from '../../config/config';

// No look-alike characters (0/O, 1/l/I) so a password read out over the phone is typed right.
const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const ALL = LETTERS + DIGITS;

const pickFrom = (set: string) => set[crypto.randomInt(0, set.length)];

/** A random temporary password like "Kx7m-42Pq-Ra9v": 12 characters, always with letters and digits. */
export function generateTempPassword(): string {
  const chars = Array.from({ length: 12 }, () => pickFrom(ALL));
  // Guarantee at least one letter and one digit (the password rules need both).
  chars[crypto.randomInt(0, 6)] = pickFrom(LETTERS);
  chars[crypto.randomInt(6, 12)] = pickFrom(DIGITS);
  const text = chars.join('');
  return `${text.slice(0, 4)}-${text.slice(4, 8)}-${text.slice(8, 12)}`;
}

export const TEMP_PASSWORD_DAYS = 7;

/** A temporary password, its hash and when it stops working. The plain password is shown to the admin once. */
export async function createTempPassword(now = Date.now()) {
  const tempPassword = generateTempPassword();
  return {
    tempPassword,
    passwordHash: await bcrypt.hash(tempPassword, config.saltRounds),
    expiresAt: new Date(now + TEMP_PASSWORD_DAYS * 24 * 60 * 60 * 1000),
  };
}

/** "Sign out everywhere" moment, rounded down to the second (tokens carry whole seconds). */
export const sessionCutoff = (now = Date.now()) => new Date(Math.floor(now / 1000) * 1000);

export const INDIA_TIME_ZONE = 'Asia/Kolkata';

/** YYYY-MM-DD of a moment in a time zone. */
export function dayKey(date: Date, timeZone = INDIA_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/**
 * The last `days` calendar days (oldest first) with a count for each, filling days that had none with 0.
 * `counts` maps YYYY-MM-DD → count.
 */
export function fillDays(counts: Record<string, number>, days: number, now = new Date(), timeZone = INDIA_TIME_ZONE) {
  const result: Array<{ day: string; count: number }> = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = dayKey(new Date(now.getTime() - i * 24 * 60 * 60 * 1000), timeZone);
    result.push({ day, count: counts[day] ?? 0 });
  }
  return result;
}

/** "2026-12-01" (a day in India) → the moment that day starts, or null when not a real date. */
export function startOfIndiaDay(text: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text || '')) return null;
  const date = new Date(`${text}T00:00:00+05:30`);
  return Number.isNaN(date.getTime()) || dayKey(date) !== text ? null : date;
}
