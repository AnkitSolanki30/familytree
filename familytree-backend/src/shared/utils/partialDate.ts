/**
 * Partial dates: family history is full of "about 1940" and "1965" (year only).
 * We store exactly what is known and never invent missing parts.
 */
export const DATE_ACCURACY = ['exact', 'about', 'before', 'after', 'between'] as const;
export type DateAccuracy = (typeof DATE_ACCURACY)[number];

export interface PartialDate {
  year?: number | null;
  month?: number | null;
  day?: number | null;
  accuracy?: DateAccuracy;
  toYear?: number | null;
  toMonth?: number | null;
  toDay?: number | null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const isEmptyDate = (d?: PartialDate | null): boolean => !d || d.year === undefined || d.year === null;

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

function partError(year?: number | null, month?: number | null, day?: number | null, label = 'date'): string | null {
  if (!Number.isInteger(year) || year < 1000 || year > 9999) return `Enter a valid year for the ${label}.`;
  if (month !== undefined && month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) {
    return `Enter a valid month for the ${label}.`;
  }
  if (day !== undefined && day !== null) {
    if (month === undefined || month === null) return `Choose a month for the ${label} when you give a day.`;
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth(year, month)) return `Enter a valid day for the ${label}.`;
  }
  return null;
}

/** Number that sorts dates: yyyymmdd with missing parts as 0. null when no year. */
export function sortKey(d?: PartialDate | null): number | null {
  if (isEmptyDate(d)) return null;
  return d.year * 10000 + (d.month || 0) * 100 + (d.day || 0);
}

function endKey(d: PartialDate): number {
  if (d.accuracy === 'between' && d.toYear) return d.toYear * 10000 + (d.toMonth || 0) * 100 + (d.toDay || 0);
  return sortKey(d);
}

const todayKey = (now: Date) => now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();

/** Returns an error message, or null when the date is valid (empty dates are valid). */
export function validatePartialDate(d: PartialDate | null | undefined, label = 'date', now = new Date()): string | null {
  if (isEmptyDate(d)) {
    if (d && (d.month || d.day)) return `Enter the year for the ${label}.`;
    return null;
  }
  const accuracy = d.accuracy || 'exact';
  if (!DATE_ACCURACY.includes(accuracy)) return `Choose how sure you are about the ${label}.`;
  const err = partError(d.year, d.month, d.day, label);
  if (err) return err;
  if (sortKey(d) > todayKey(now)) return `The ${label} cannot be in the future.`;
  if (accuracy === 'between') {
    if (!d.toYear) return `Enter the second year for "between" in the ${label}.`;
    const toErr = partError(d.toYear, d.toMonth, d.toDay, label);
    if (toErr) return toErr;
    if (endKey(d) <= sortKey(d)) return `The second ${label} must be after the first.`;
    if (endKey(d) > todayKey(now)) return `The ${label} cannot be in the future.`;
  }
  return null;
}

/** Keeps only the meaningful parts (drops "to" parts unless accuracy is between). */
export function cleanPartialDate(d?: PartialDate | null): PartialDate | null {
  if (isEmptyDate(d)) return null;
  const accuracy = d.accuracy || 'exact';
  const out: PartialDate = { year: d.year, accuracy };
  if (d.month) out.month = d.month;
  if (d.month && d.day) out.day = d.day;
  if (accuracy === 'between') {
    out.toYear = d.toYear;
    if (d.toMonth) out.toMonth = d.toMonth;
    if (d.toMonth && d.toDay) out.toDay = d.toDay;
  }
  return out;
}

/** -1 / 0 / 1 by sort key; empty dates sort last. */
export function compareDates(a?: PartialDate | null, b?: PartialDate | null): number {
  const ka = sortKey(a);
  const kb = sortKey(b);
  if (ka === null && kb === null) return 0;
  if (ka === null) return 1;
  if (kb === null) return -1;
  return ka === kb ? 0 : ka < kb ? -1 : 1;
}

/** Whole years from `from` to `to` (or now). approximate = parts were missing or the date is not exact. */
export function yearsBetween(from?: PartialDate | null, to?: PartialDate | Date | null, now = new Date()) {
  if (isEmptyDate(from)) return null;
  let end: PartialDate;
  if (to instanceof Date || !to) {
    const at = (to as Date) || now;
    end = { year: at.getFullYear(), month: at.getMonth() + 1, day: at.getDate(), accuracy: 'exact' };
  } else {
    end = to;
  }
  if (isEmptyDate(end)) return null;
  let years = end.year - from.year;
  const full = from.month && from.day && end.month && end.day;
  if (full && (end.month < from.month || (end.month === from.month && end.day < from.day))) years -= 1;
  const approximate = !full || (from.accuracy || 'exact') !== 'exact' || (end.accuracy || 'exact') !== 'exact';
  return { years: Math.max(0, years), approximate };
}

export function formatPartialDate(d?: PartialDate | null): string {
  if (isEmptyDate(d)) return '';
  const one = (y: number, m?: number | null, day?: number | null) =>
    [day && m ? day : null, m ? MONTHS[m - 1] : null, y].filter(Boolean).join(' ');
  const main = one(d.year, d.month, d.day);
  switch (d.accuracy) {
    case 'about':
      return `about ${main}`;
    case 'before':
      return `before ${main}`;
    case 'after':
      return `after ${main}`;
    case 'between':
      return `between ${main} and ${one(d.toYear, d.toMonth, d.toDay)}`;
    default:
      return main;
  }
}

/** Default "living" when not given: no birth year → living; born within the last 100 years → living. */
export function isLivingDefault(birth?: PartialDate | null, now = new Date()): boolean {
  if (isEmptyDate(birth)) return true;
  return birth.year > now.getFullYear() - 100;
}
