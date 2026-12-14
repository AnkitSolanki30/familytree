import { PartialDate } from '../../shared/utils/partialDate';
import { childrenOf, parentsOf, partnersOf } from '../treeGraph/graph.helpers';
import { GraphIndex } from '../treeGraph/graph.types';

export interface DatedPerson {
  _id: string;
  firstName: string;
  lastName?: string;
  isLiving: boolean;
  isPlaceholder?: boolean;
  birth?: { date?: PartialDate | null } | null;
  death?: { date?: PartialDate | null } | null;
}

export interface DatedPartnership {
  partners: string[];
  status: string;
  start?: { date?: PartialDate | null } | null;
}

export interface Upcoming {
  kind: 'birthday' | 'anniversary' | 'deathAnniversary';
  personIds: string[];
  title: string;
  date: string; // yyyy-mm-dd of the next occurrence
  daysAway: number;
  years: number | null; // turning N / Nth anniversary (null when the year is unknown)
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const DAY = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Next date (today or later) with this month/day. 29 Feb falls on 28 Feb in other years. */
export function nextOccurrence(month: number, day: number, now: Date): Date {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let year = today.getFullYear(); year <= today.getFullYear() + 1; year += 1) {
    const d = month === 2 && day === 29 && !isLeap(year) ? 28 : day;
    const candidate = new Date(year, month - 1, d);
    if (candidate >= today) return candidate;
  }
  return new Date(today.getFullYear() + 1, month - 1, day);
}

const hasDayMonth = (d?: PartialDate | null) =>
  Boolean(d && d.year && d.month && d.day && (d.accuracy ?? 'exact') === 'exact');

const name = (p: DatedPerson) => [p.firstName, p.lastName].filter(Boolean).join(' ');

/** Next birthdays (living), wedding anniversaries (married, both living) and death anniversaries. */
export function upcomingDates(
  persons: DatedPerson[],
  partnerships: DatedPartnership[],
  now = new Date(),
  count = 3,
): Upcoming[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const items: Upcoming[] = [];
  const add = (kind: Upcoming['kind'], ids: string[], title: string, d: PartialDate) => {
    const next = nextOccurrence(d.month, d.day, now);
    items.push({
      kind,
      personIds: ids,
      title,
      date: `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`,
      daysAway: Math.round((next.getTime() - today.getTime()) / DAY),
      years: next.getFullYear() - d.year,
    });
  };
  const byId = new Map(persons.map((p) => [String(p._id), p]));
  for (const p of persons) {
    if (p.isPlaceholder) continue;
    if (p.isLiving && hasDayMonth(p.birth?.date)) add('birthday', [String(p._id)], `${name(p)}'s birthday`, p.birth.date);
    if (!p.isLiving && hasDayMonth(p.death?.date)) add('deathAnniversary', [String(p._id)], `${name(p)}'s death anniversary`, p.death.date);
  }
  for (const ps of partnerships) {
    if (ps.status !== 'married' || !hasDayMonth(ps.start?.date)) continue;
    const [a, b] = ps.partners.map((x) => byId.get(String(x)));
    if (!a || !b || !a.isLiving || !b.isLiving) continue;
    add('anniversary', [String(a._id), String(b._id)], `${a.firstName} & ${b.firstName}'s anniversary`, ps.start.date);
  }
  return items.sort((x, y) => x.daysAway - y.daysAway || x.title.localeCompare(y.title)).slice(0, count);
}

export interface Suggestion {
  code: 'add_parents' | 'add_father' | 'add_mother' | 'add_spouse' | 'add_person';
  title: string;
  personId: string | null;
  relation: 'father' | 'mother' | 'spouse' | null;
}

const ageYears = (p: DatedPerson, now: Date) => (p.birth?.date?.year ? now.getFullYear() - p.birth.date.year : null);

/**
 * Up to 3 next steps from gaps in the tree:
 * 1. my missing parents, 2. missing parents of people in the top two generations, 3. adults (21+) without a partner.
 */
export function suggestionsFor(ix: GraphIndex, gens: Map<string, number>, me: string | null, now = new Date(), limit = 3): Suggestion[] {
  const out: Suggestion[] = [];
  // Placeholders and family friends never get "add parents / spouse" suggestions.
  const people = [...ix.persons.values()].filter((p) => !p.isPlaceholder && !p.isFamilyFriend);
  if (!people.length) return [{ code: 'add_person', title: 'Add the first person to your tree', personId: null, relation: null }];

  const parentGap = (id: string): Suggestion | null => {
    const parents = parentsOf(ix, id).map((x) => ix.persons.get(x));
    const p = ix.persons.get(id);
    const whose = id === me ? 'your' : `${p.firstName}'s`;
    if (!parents.length) return { code: 'add_parents', title: `Add ${whose} parents`, personId: id, relation: 'father' };
    if (parents.length === 1) {
      const missing = parents[0]?.gender === 'female' ? 'father' : 'mother';
      return { code: missing === 'father' ? 'add_father' : 'add_mother', title: `Add ${whose} ${missing}`, personId: id, relation: missing };
    }
    return null;
  };

  if (me && ix.persons.has(me)) {
    const s = parentGap(me);
    if (s) out.push(s);
  }
  const top = people
    .filter((p) => p._id !== me && (gens.get(p._id) ?? 99) <= 2)
    .sort((a, b) => (a.birth?.date?.year ?? 9999) - (b.birth?.date?.year ?? 9999));
  for (const p of top) {
    if (out.length >= limit) break;
    // Only people who are already connected (an unconnected person gets "Link" in the tray instead).
    if (!childrenOf(ix, p._id).length && !partnersOf(ix, p._id).length) continue;
    const s = parentGap(p._id);
    if (s) out.push(s);
  }
  const adults = people.filter((p) => {
    const age = ageYears(p as DatedPerson, now);
    return age !== null && age >= 21 && p.isLiving && !partnersOf(ix, p._id).length;
  });
  if (me && adults.some((a) => a._id === me)) adults.unshift(adults.splice(adults.findIndex((a) => a._id === me), 1)[0]);
  for (const p of adults) {
    if (out.length >= limit) break;
    out.push({ code: 'add_spouse', title: p._id === me ? 'Add your spouse' : `Add ${p.firstName}'s spouse`, personId: p._id, relation: 'spouse' });
  }
  return out.slice(0, limit);
}
