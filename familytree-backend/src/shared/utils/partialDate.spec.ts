import {
  cleanPartialDate,
  compareDates,
  formatPartialDate,
  isLivingDefault,
  sortKey,
  validatePartialDate,
  yearsBetween,
} from './partialDate';

const NOW = new Date(2026, 11, 3); // 3 Dec 2026

describe('validatePartialDate', () => {
  it('accepts empty, year-only, month+year and full dates', () => {
    expect(validatePartialDate(null, 'birth date', NOW)).toBeNull();
    expect(validatePartialDate({ year: 1940 }, 'birth date', NOW)).toBeNull();
    expect(validatePartialDate({ year: 1940, month: 2 }, 'birth date', NOW)).toBeNull();
    expect(validatePartialDate({ year: 2024, month: 2, day: 29 }, 'birth date', NOW)).toBeNull();
  });

  it('rejects impossible parts', () => {
    expect(validatePartialDate({ year: 2023, month: 2, day: 29 }, 'birth date', NOW)).toMatch(/valid day/);
    expect(validatePartialDate({ year: 1940, month: 13 }, 'birth date', NOW)).toMatch(/valid month/);
    expect(validatePartialDate({ year: 940 }, 'birth date', NOW)).toMatch(/valid year/);
    expect(validatePartialDate({ year: 1940, day: 5 } as any, 'birth date', NOW)).toMatch(/month/);
    expect(validatePartialDate({ month: 5 } as any, 'birth date', NOW)).toMatch(/year/);
    expect(validatePartialDate({ year: 1940, accuracy: 'roughly' as any }, 'birth date', NOW)).toMatch(/how sure/);
  });

  it('rejects future dates', () => {
    expect(validatePartialDate({ year: 2026, month: 12, day: 4 }, 'birth date', NOW)).toMatch(/future/);
    expect(validatePartialDate({ year: 2026, month: 12, day: 3 }, 'birth date', NOW)).toBeNull();
    expect(validatePartialDate({ year: 2027 }, 'birth date', NOW)).toMatch(/future/);
  });

  it('checks "between" ranges', () => {
    expect(validatePartialDate({ year: 1938, accuracy: 'between' }, 'birth date', NOW)).toMatch(/second year/);
    expect(validatePartialDate({ year: 1938, accuracy: 'between', toYear: 1937 }, 'birth date', NOW)).toMatch(/after the first/);
    expect(validatePartialDate({ year: 1938, accuracy: 'between', toYear: 1940 }, 'birth date', NOW)).toBeNull();
  });
});

describe('helpers', () => {
  it('sorts with missing parts as zero and empties last', () => {
    expect(sortKey({ year: 1965, month: 7, day: 4 })).toBe(19650704);
    expect(sortKey({ year: 1965 })).toBe(19650000);
    expect(sortKey(null)).toBeNull();
    const list = [null, { year: 1972 }, { year: 1965, month: 7 }, { year: 1968 }];
    expect(list.sort(compareDates)).toEqual([{ year: 1965, month: 7 }, { year: 1968 }, { year: 1972 }, null]);
  });

  it('cleans stray parts', () => {
    expect(cleanPartialDate({ year: 1940, day: 5, toYear: 1950 })).toEqual({ year: 1940, accuracy: 'exact' });
    expect(cleanPartialDate({ year: 1938, accuracy: 'between', toYear: 1940 })).toEqual({ year: 1938, accuracy: 'between', toYear: 1940 });
    expect(cleanPartialDate({ year: null })).toBeNull();
  });

  it('computes ages, exact only when both dates are full', () => {
    expect(yearsBetween({ year: 1938, month: 8, day: 12 }, { year: 2011, month: 1, day: 3 })).toEqual({ years: 72, approximate: false });
    expect(yearsBetween({ year: 1992, month: 3, day: 14 }, null, NOW)).toEqual({ years: 34, approximate: false });
    expect(yearsBetween({ year: 1942 }, null, NOW)).toEqual({ years: 84, approximate: true });
    expect(yearsBetween({ year: 1942, accuracy: 'about' }, { year: 2000, month: 1, day: 1 })).toEqual({ years: 58, approximate: true });
    expect(yearsBetween(null, null, NOW)).toBeNull();
  });

  it('formats for display', () => {
    expect(formatPartialDate({ year: 1938, month: 8, day: 12 })).toBe('12 Aug 1938');
    expect(formatPartialDate({ year: 1938, month: 8 })).toBe('Aug 1938');
    expect(formatPartialDate({ year: 1938, accuracy: 'about' })).toBe('about 1938');
    expect(formatPartialDate({ year: 1938, accuracy: 'between', toYear: 1940 })).toBe('between 1938 and 1940');
    expect(formatPartialDate(null)).toBe('');
  });

  it('defaults living by birth year', () => {
    expect(isLivingDefault(null, NOW)).toBe(true);
    expect(isLivingDefault({ year: 1930 }, NOW)).toBe(true);
    expect(isLivingDefault({ year: 1926 }, NOW)).toBe(false);
  });
});
