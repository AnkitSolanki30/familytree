import {
  ageOf,
  buildSearchText,
  completeness,
  initials,
  lifeYears,
  missingKeys,
  personWarnings,
  preparePerson,
} from './people.helpers';

const now = new Date(2026, 11, 3);

describe('preparePerson', () => {
  it('defaults living from the birth year', () => {
    expect(preparePerson({ firstName: 'A', birth: { date: { year: 1990 } } }, now).value.isLiving).toBe(true);
    expect(preparePerson({ firstName: 'A', birth: { date: { year: 1900 } } }, now).value.isLiving).toBe(false);
    expect(preparePerson({ firstName: 'A' }, now).value.isLiving).toBe(true);
    expect(preparePerson({ firstName: 'A', isLiving: false }, now).value.isLiving).toBe(false);
  });

  it('builds search text and the birth sort key', () => {
    const { value } = preparePerson({ firstName: 'Arjun', lastName: 'Sharma', regionalName: 'अर्जुन', birth: { date: { year: 1992, month: 3 } } }, now);
    expect(value.searchText).toBe('arjun sharma अर्जुन');
    expect(value.birthSort).toBe(19920300);
  });

  it('rejects invalid and future dates', () => {
    expect(preparePerson({ firstName: 'A', birth: { date: { year: 1992, month: 2, day: 30 } } }, now).error).toMatch(/valid day/);
    expect(preparePerson({ firstName: 'A', birth: { date: { year: 2027 } } }, now).error).toMatch(/future/);
  });

  it('rejects death details for living people and death before birth', () => {
    expect(preparePerson({ firstName: 'A', isLiving: true, death: { place: 'Pune' } }, now).error).toMatch(/has died/);
    expect(
      preparePerson({ firstName: 'A', isLiving: false, birth: { date: { year: 1950 } }, death: { date: { year: 1940 } } }, now).error,
    ).toMatch(/on or after/);
  });

  it('clears death details when living', () => {
    expect(preparePerson({ firstName: 'A', isLiving: true, death: { date: null } }, now).value.death).toEqual({ date: null, place: '', finalRestPlace: '' });
  });
});

describe('name not known', () => {
  it('is saved as "Unknown"; without the flag a first name is required', () => {
    expect(preparePerson({ nameUnknown: true, lastName: 'Solanki' }, now).value).toMatchObject({ firstName: 'Unknown', searchText: 'unknown solanki' });
    expect(preparePerson({ nameUnknown: true, firstName: 'Typed' }, now).value.firstName).toBe('Unknown');
    expect(preparePerson({ firstName: '  ' }, now).error).toBe('First name is required');
    expect(missingKeys({ nameUnknown: true, birth: { date: { year: 1990 }, place: 'X' } }, 1)).toEqual(['name']);
  });
});

describe('display helpers', () => {
  it('life years', () => {
    expect(lifeYears({ isLiving: true, birth: { date: { year: 1992 } } })).toBe('b. 1992');
    expect(lifeYears({ isLiving: false, birth: { date: { year: 1938 } }, death: { date: { year: 2010 } } })).toBe('1938 – 2010');
    expect(lifeYears({ isLiving: false, birth: { date: { year: 1938, accuracy: 'about' } } })).toBe('c. 1938 – ?');
    expect(lifeYears({ isLiving: true })).toBe('');
  });

  it('initials and search text', () => {
    expect(initials({ firstName: 'arjun', lastName: 'sharma' })).toBe('AS');
    expect(buildSearchText({ firstName: ' Ram  ', nickname: 'Bablu' })).toBe('ram bablu');
  });

  it('age now and at death', () => {
    expect(ageOf({ isLiving: true, birth: { date: { year: 1992, month: 3, day: 15 } } }, now)).toEqual({ years: 34, approximate: false, atDeath: false });
    expect(ageOf({ isLiving: false, birth: { date: { year: 1938 } }, death: { date: { year: 2010 } } }, now)).toEqual({ years: 72, approximate: true, atDeath: true });
    expect(ageOf({ isLiving: false, birth: { date: { year: 1938 } } }, now)).toBeNull();
    expect(ageOf({ isLiving: true }, now)).toBeNull();
  });
});

describe('personWarnings', () => {
  const me = { firstName: 'Arjun', isLiving: true, birth: { date: { year: 1992 } } };

  it('parent age gap', () => {
    expect(personWarnings(me, { parents: [{ firstName: 'Suresh', birth: { date: { year: 1985 } } }] }, now)[0].code).toBe('parent_too_young');
    expect(personWarnings(me, { parents: [{ firstName: 'Suresh', birth: { date: { year: 1915 } } }] }, now)[0].code).toBe('parent_too_old');
    expect(personWarnings(me, { parents: [{ firstName: 'Suresh', birth: { date: { year: 1965 } } }] }, now)).toEqual([]);
  });

  it('living but very old', () => {
    expect(personWarnings({ firstName: 'Old', isLiving: true, birth: { date: { year: 1900 } } }, {}, now)[0].code).toBe('living_too_old');
  });

  it('marriage before 15', () => {
    expect(personWarnings(me, { partnerships: [{ start: { date: { year: 2005 } } }] }, now)[0].code).toBe('married_too_young');
  });

  it('died before a child was born: father allows about a year, mother none', () => {
    const dad = { firstName: 'Dad', isLiving: false, birth: { date: { year: 1960 } }, death: { date: { year: 1991, month: 6 } } };
    const child = { firstName: 'Kid', birth: { date: { year: 1992, month: 2 } } };
    expect(personWarnings(dad, { children: [{ person: child, asFather: true }] }, now)).toEqual([]);
    expect(personWarnings(dad, { children: [{ person: child, asFather: false }] }, now)[0].code).toBe('died_before_child');
    const late = { firstName: 'Kid', birth: { date: { year: 1994 } } };
    expect(personWarnings(dad, { children: [{ person: late, asFather: true }] }, now)[0].code).toBe('died_before_child');
  });
});

describe('completeness and missing', () => {
  it('scores filled fields and family', () => {
    expect(completeness({ firstName: 'A', gender: 'unknown' }, { parents: 0, partners: 0, children: 0 })).toBe(20);
    expect(
      completeness(
        { firstName: 'A', lastName: 'B', gender: 'male', isLiving: true, birth: { date: { year: 1990 }, place: 'Pune' }, gotra: 'X', occupation: 'Y' },
        { parents: 2, partners: 1, children: 0 },
      ),
    ).toBe(100);
  });

  it('missing keys', () => {
    expect(missingKeys({ firstName: 'A', isLiving: false }, 0)).toEqual(['birthDate', 'birthPlace', 'parents', 'deathDate']);
    expect(missingKeys({ firstName: 'A', birth: { date: { year: 1990 }, place: 'X' } }, 1)).toEqual([]);
  });
});
