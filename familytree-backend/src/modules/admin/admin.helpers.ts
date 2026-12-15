import * as crypto from 'crypto';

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
