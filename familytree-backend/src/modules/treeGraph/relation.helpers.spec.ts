import { buildIndex } from './graph.helpers';
import { bloodLabel, relationOrNone } from './relation.helpers';
import { F, sampleFamily } from './testFamily';

const ix = buildIndex(sampleFamily);
const rel = (from: string, to: string) => relationOrNone(ix, from, to);

describe('relation labels from Arjun', () => {
  it.each([
    [F.arjun, 'You'],
    [F.suresh, 'Father'],
    [F.anita, 'Mother'],
    [F.ramesh, 'Grandfather'],
    [F.kamla, 'Grandmother'],
    [F.mohan, 'Grandfather'],
    [F.shiv, 'Great-grandfather'],
    [F.kavya, 'Sister'],
    [F.neel, 'Half-brother'],
    [F.meena, 'Aunt'],
    [F.dinesh, 'Uncle'],
    [F.rajiv, 'Uncle (by marriage)'],
    [F.rohan, 'First cousin'],
    [F.priya, 'Wife'],
    [F.aarav, 'Son'],
    [F.sunita, 'Mother-in-law'],
    [F.rekha, 'Step-mother'],
    [F.guru, 'Not related in this tree'],
    [F.mitra, 'Friend'],
    [F.pandit, 'Family friend'],
  ])('%s → %s', (to, label) => {
    expect(rel(F.arjun, to)).toBe(label);
  });
});

describe('other points of view', () => {
  it('cousins and removed cousins', () => {
    expect(rel(F.rohan, F.arjun)).toBe('First cousin');
    expect(rel(F.rohan, F.aarav)).toBe('First cousin once removed');
    expect(rel(F.aarav, F.rohan)).toBe('First cousin once removed');
  });

  it('great relatives', () => {
    expect(rel(F.aarav, F.ramesh)).toBe('Great-grandfather');
    expect(rel(F.aarav, F.dinesh)).toBe('Great-uncle');
    expect(rel(F.shiv, F.aarav)).toBe('Great-great-grandson');
    expect(rel(F.dinesh, F.aarav)).toBe('Grand-nephew');
  });

  it('in-laws', () => {
    expect(rel(F.priya, F.suresh)).toBe('Father-in-law');
    expect(rel(F.priya, F.kavya)).toBe('Sister-in-law');
    expect(rel(F.suresh, F.priya)).toBe('Daughter-in-law');
    expect(rel(F.kavya, F.priya)).toBe('Sister-in-law');
    expect(rel(F.kamla, F.priya)).toBe('Granddaughter-in-law');
    expect(rel(F.meena, F.priya)).toBe("Nephew's wife");
    expect(rel(F.priya, F.dinesh)).toBe("Husband's uncle");
    expect(rel(F.suresh, F.rekha)).toBe('Ex-wife');
  });

  it('friends are not relatives', () => {
    expect(rel(F.mitra, F.arjun)).toBe('Friend');
    expect(rel(F.mitra, F.suresh)).toBe('Not related in this tree');
    expect(rel(F.suresh, F.mitra)).toBe('Family friend');
  });

  it('step-children', () => {
    expect(rel(F.rekha, F.kavya)).toBe('Stepdaughter');
  });

  it('neutral words for unknown gender and higher cousins', () => {
    expect(bloodLabel({ up: 1, down: 0, half: false }, 'unknown')).toBe('parent');
    expect(bloodLabel({ up: 3, down: 3, half: false }, 'male')).toBe('second cousin');
    expect(bloodLabel({ up: 3, down: 5, half: false }, 'male')).toBe('second cousin twice removed');
  });
});
