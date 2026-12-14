import {
  cleanPartialDate,
  isEmptyDate,
  isLivingDefault,
  PartialDate,
  sortKey,
  validatePartialDate,
  yearsBetween,
} from '../../shared/utils/partialDate';

export interface PersonLike {
  firstName?: string;
  middleName?: string;
  lastName?: string;
  regionalName?: string;
  nickname?: string;
  gender?: string;
  isLiving?: boolean;
  birth?: { date?: PartialDate | null; place?: string } | null;
  death?: { date?: PartialDate | null; place?: string; finalRestPlace?: string } | null;
  [key: string]: any;
}

/** First name stored for people whose name is not known. */
export const UNKNOWN_NAME = 'Unknown';

export interface Warning {
  code: string;
  message: string;
}

/** Fields a client may set on a person (anything else is ignored). */
export const PERSON_FIELDS = [
  'firstName',
  'middleName',
  'lastName',
  'regionalName',
  'nickname',
  'gender',
  'isLiving',
  'birth',
  'death',
  'gotra',
  'kuldevi',
  'nativePlace',
  'community',
  'religion',
  'occupation',
  'phone',
  'email',
  'notes',
  'isFamilyFriend',
  'nameUnknown',
];

/** Culture fields offered as suggestions from values already in the tree. */
export const SUGGEST_FIELDS = ['gotra', 'kuldevi', 'nativePlace', 'community', 'religion', 'occupation'];

export const fullName = (p: PersonLike) => [p?.firstName, p?.middleName, p?.lastName].filter(Boolean).join(' ');

export const initials = (p: PersonLike) =>
  [p?.firstName, p?.lastName]
    .filter(Boolean)
    .map((n) => String(n).trim()[0])
    .join('')
    .toUpperCase();

/** Lower-case text used for "contains" search over every name a person is known by. */
export function buildSearchText(p: PersonLike): string {
  return [p.firstName, p.middleName, p.lastName, p.nickname, p.regionalName]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** "1938 – 2010", "b. 1992", "1938 – ?" (deceased, no death year), "" (nothing known). */
export function lifeYears(p: PersonLike): string {
  const born = p.birth?.date?.year;
  const died = p.death?.date?.year;
  const about = (d?: PartialDate | null) => (d && d.accuracy && d.accuracy !== 'exact' ? 'c. ' : '');
  if (p.isLiving === false) {
    if (!born && !died) return '';
    return `${born ? about(p.birth.date) + born : '?'} – ${died ? about(p.death.date) + died : '?'}`;
  }
  return born ? `b. ${about(p.birth.date)}${born}` : '';
}

/** Age now (living) or age at death (deceased). null when it cannot be worked out. */
export function ageOf(p: PersonLike, now = new Date()) {
  if (isEmptyDate(p.birth?.date)) return null;
  if (p.isLiving === false) {
    if (isEmptyDate(p.death?.date)) return null;
    const r = yearsBetween(p.birth.date, p.death.date, now);
    return r ? { ...r, atDeath: true } : null;
  }
  const r = yearsBetween(p.birth.date, null, now);
  return r ? { ...r, atDeath: false } : null;
}

/**
 * Validates and normalises a create/update body (merged with the stored person for updates).
 * Returns the clean values or the first error message.
 */
export function preparePerson(input: PersonLike, now = new Date()): { value?: PersonLike; error?: string } {
  const value: PersonLike = { ...input };
  // "I don't remember the name" → saved as "Unknown"; otherwise a first name is required.
  if (value.nameUnknown) value.firstName = UNKNOWN_NAME;
  else if (!String(value.firstName ?? '').trim()) return { error: 'First name is required' };
  const birthDate = cleanPartialDate(input.birth?.date);
  const birthErr = validatePartialDate(input.birth?.date, 'birth date', now);
  if (birthErr) return { error: birthErr };
  value.birth = { date: birthDate, place: (input.birth?.place ?? '').trim() };

  if (value.isLiving === undefined || value.isLiving === null) value.isLiving = isLivingDefault(birthDate, now);

  const hasDeathDetails =
    !isEmptyDate(input.death?.date) || Boolean(input.death?.place?.trim()) || Boolean(input.death?.finalRestPlace?.trim());
  if (value.isLiving && hasDeathDetails) return { error: 'Death details can only be given for someone who has died.' };

  const deathErr = validatePartialDate(input.death?.date, 'death date', now);
  if (deathErr) return { error: deathErr };
  const deathDate = value.isLiving ? null : cleanPartialDate(input.death?.date);
  if (deathDate && birthDate && sortKey(deathDate) < sortKey(birthDate)) {
    return { error: 'The death date must be on or after the birth date.' };
  }
  value.death = value.isLiving
    ? { date: null, place: '', finalRestPlace: '' }
    : { date: deathDate, place: (input.death?.place ?? '').trim(), finalRestPlace: (input.death?.finalRestPlace ?? '').trim() };

  value.searchText = buildSearchText(value);
  value.birthSort = sortKey(birthDate);
  return { value };
}

const yearOf = (d?: PartialDate | null) => (isEmptyDate(d) ? null : d.year);

export interface WarningContext {
  parents?: PersonLike[];
  children?: { person: PersonLike; asFather: boolean }[];
  partnerships?: { start?: { date?: PartialDate | null } | null }[];
}

/** Soft checks shown after save. They never block saving. */
export function personWarnings(p: PersonLike, ctx: WarningContext = {}, now = new Date()): Warning[] {
  const warnings: Warning[] = [];
  const born = yearOf(p.birth?.date);
  const name = p.firstName || 'This person';

  if (p.isLiving !== false && born !== null && now.getFullYear() - born > 110) {
    warnings.push({ code: 'living_too_old', message: `${name} is marked living but was born more than 110 years ago.` });
  }

  for (const parent of ctx.parents ?? []) {
    const pb = yearOf(parent.birth?.date);
    if (pb === null || born === null) continue;
    const gap = born - pb;
    if (gap < 12) warnings.push({ code: 'parent_too_young', message: `${parent.firstName} is less than 12 years older than ${name}.` });
    else if (gap > 70) warnings.push({ code: 'parent_too_old', message: `${parent.firstName} is more than 70 years older than ${name}.` });
  }

  for (const { person: child, asFather } of ctx.children ?? []) {
    const cb = yearOf(child.birth?.date);
    if (cb !== null && born !== null) {
      const gap = cb - born;
      if (gap < 12) warnings.push({ code: 'parent_too_young', message: `${name} is less than 12 years older than ${child.firstName}.` });
      else if (gap > 70) warnings.push({ code: 'parent_too_old', message: `${name} is more than 70 years older than ${child.firstName}.` });
    }
    const died = p.isLiving === false ? sortKey(p.death?.date) : null;
    const childBorn = sortKey(child.birth?.date);
    if (died !== null && childBorn !== null) {
      // A father can die up to about a year before the child is born; a mother cannot.
      const tooEarly = asFather ? childBorn - died > 10000 : childBorn > died;
      if (tooEarly) warnings.push({ code: 'died_before_child', message: `${name} died before ${child.firstName} was born.` });
    }
  }

  for (const partnership of ctx.partnerships ?? []) {
    const start = yearOf(partnership.start?.date);
    if (start !== null && born !== null && start - born < 15) {
      warnings.push({ code: 'married_too_young', message: `${name} was younger than 15 at the start of a marriage.` });
    }
  }
  return dedupe(warnings);
}

function dedupe(list: Warning[]): Warning[] {
  const seen = new Set<string>();
  return list.filter((w) => (seen.has(w.message) ? false : (seen.add(w.message), true)));
}

/** Simple profile completeness (0–100) used on the profile and people list. */
export function completeness(p: PersonLike, family: { parents: number; partners: number; children: number }): number {
  const checks = [
    Boolean(p.firstName),
    Boolean(p.lastName),
    p.gender && p.gender !== 'unknown',
    !isEmptyDate(p.birth?.date),
    Boolean(p.birth?.place),
    p.isLiving !== false || !isEmptyDate(p.death?.date),
    Boolean(p.nativePlace || p.gotra),
    family.parents > 0,
    family.partners > 0 || family.children > 0,
    Boolean(p.occupation || p.notes),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

/** Which "missing" filter keys a person matches (people list filter). */
export function missingKeys(p: PersonLike, parentsCount: number): string[] {
  const keys: string[] = [];
  if (p.nameUnknown) keys.push('name');
  if (isEmptyDate(p.birth?.date)) keys.push('birthDate');
  if (!p.birth?.place) keys.push('birthPlace');
  if (parentsCount === 0) keys.push('parents');
  if (p.isLiving === false && isEmptyDate(p.death?.date)) keys.push('deathDate');
  return keys;
}
