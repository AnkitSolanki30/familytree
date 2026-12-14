import { buildIndex, computeGenerations } from '../treeGraph/graph.helpers';
import { F, sampleFamily } from '../treeGraph/testFamily';
import { nextOccurrence, suggestionsFor, upcomingDates } from './dashboard.helpers';

const iso = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

describe('nextOccurrence', () => {
  it('today counts, past dates move to next year', () => {
    const now = new Date(2026, 11, 3);
    expect(iso(nextOccurrence(12, 3, now))).toBe('2026-12-3');
    expect(iso(nextOccurrence(1, 5, now))).toBe('2027-1-5');
  });
  it('29 Feb shows on 28 Feb in non-leap years', () => {
    expect(iso(nextOccurrence(2, 29, new Date(2026, 0, 10)))).toBe('2026-2-28');
    expect(iso(nextOccurrence(2, 29, new Date(2027, 11, 1)))).toBe('2028-2-29');
  });
});

describe('upcomingDates', () => {
  const now = new Date(2026, 11, 20);
  const persons = [
    { _id: 'a', firstName: 'Arjun', isLiving: true, birth: { date: { year: 1992, month: 1, day: 2 } } },
    { _id: 'p', firstName: 'Priya', isLiving: true, birth: { date: { year: 1994, month: 12, day: 25 } } },
    { _id: 'r', firstName: 'Ramesh', isLiving: false, birth: { date: { year: 1938, month: 12, day: 21 } }, death: { date: { year: 2010, month: 12, day: 22 } } },
    { _id: 'k', firstName: 'Kamla', isLiving: true, birth: { date: { year: 1942, accuracy: 'about' as const } } },
    { _id: 'x', firstName: 'NoDay', isLiving: true, birth: { date: { year: 1990, month: 5 } } },
  ];
  const partnerships = [
    { partners: ['a', 'p'], status: 'married', start: { date: { year: 2019, month: 12, day: 30 } } },
    { partners: ['r', 'k'], status: 'married', start: { date: { year: 1960, month: 12, day: 23 } } },
  ];

  it('wraps from December into January and skips incomplete dates', () => {
    const list = upcomingDates(persons, partnerships, now, 10);
    expect(list.map((u) => u.kind + ':' + u.date)).toEqual([
      'deathAnniversary:2026-12-22',
      'birthday:2026-12-25',
      'anniversary:2026-12-30',
      'birthday:2027-01-02',
    ]);
    expect(list[1]).toMatchObject({ years: 32, daysAway: 5, personIds: ['p'] });
    expect(list[3].years).toBe(35);
  });

  it('skips birthdays of deceased people and anniversaries with a deceased partner; limits to 3', () => {
    const list = upcomingDates(persons, partnerships, now);
    expect(list).toHaveLength(3);
    expect(list.some((u) => u.title.includes('Ramesh') && u.kind === 'birthday')).toBe(false);
    expect(list.some((u) => u.title.includes('Kamla'))).toBe(false);
  });
});

describe('suggestionsFor', () => {
  it('a tree with only me asks for my parents first', () => {
    const ix = buildIndex({ persons: [{ _id: 'me', firstName: 'Me', gender: 'male', isLiving: true, birth: { date: { year: 1990 } } }], parentChild: [], partnerships: [] });
    const list = suggestionsFor(ix, computeGenerations(ix), 'me', new Date(2026, 0, 1));
    expect(list[0]).toEqual({ code: 'add_parents', title: 'Add your parents', personId: 'me', relation: 'father' });
    expect(list[1]).toMatchObject({ code: 'add_spouse', title: 'Add your spouse' });
  });

  it('an empty tree asks for the first person', () => {
    const ix = buildIndex({ persons: [], parentChild: [], partnerships: [] });
    expect(suggestionsFor(ix, new Map(), null)[0].code).toBe('add_person');
  });

  it('suggests the missing parent of top generations and spouses for single adults', () => {
    const ix = buildIndex(sampleFamily);
    const list = suggestionsFor(ix, computeGenerations(ix), F.arjun, new Date(2026, 0, 1));
    // Arjun has both parents; Shiv (gen 1) has none; Kamla (gen 2) has none.
    expect(list[0]).toMatchObject({ code: 'add_parents', personId: F.shiv });
    expect(list).toHaveLength(3);
  });
});

describe('suggestionsFor with family friends', () => {
  it('never suggests parents or a spouse for a family friend', () => {
    const ix = buildIndex({
      persons: [{ _id: 'f', firstName: 'Mitra', gender: 'male', isLiving: true, isFamilyFriend: true, birth: { date: { year: 1980 } } }],
      parentChild: [],
      partnerships: [],
    });
    expect(suggestionsFor(ix, computeGenerations(ix), null)[0].code).toBe('add_person');
  });
});
