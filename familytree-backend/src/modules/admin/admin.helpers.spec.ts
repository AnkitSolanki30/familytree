import { checkPassword } from '../user/user.helpers';
import { dayKey, fillDays, generateTempPassword, sessionCutoff, startOfIndiaDay } from './admin.helpers';

describe('generateTempPassword', () => {
  it('is 12 easy-to-read characters in three groups, with a letter and a digit', () => {
    for (let i = 0; i < 500; i += 1) {
      const password = generateTempPassword();
      expect(password).toMatch(/^[a-hjkmnp-zA-HJKMNP-Z2-9]{4}-[a-hjkmnp-zA-HJKMNP-Z2-9]{4}-[a-hjkmnp-zA-HJKMNP-Z2-9]{4}$/);
      expect(password).not.toMatch(/[01ilLoIO]/);
      expect(password).toMatch(/[A-Za-z]/);
      expect(password).toMatch(/\d/);
      expect(checkPassword(password)).toBeNull();
    }
  });

  it('is different every time', () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateTempPassword()));
    expect(seen.size).toBe(200);
  });
});

describe('India-time day helpers', () => {
  it('dayKey uses India time, not UTC', () => {
    // 20:00 UTC on 14 Dec is 01:30 on 15 Dec in India
    expect(dayKey(new Date('2026-12-14T20:00:00Z'))).toBe('2026-12-15');
    expect(dayKey(new Date('2026-12-14T18:00:00Z'))).toBe('2026-12-14');
  });

  it('fillDays lists the last N days oldest first, with 0 for quiet days', () => {
    const now = new Date('2026-12-15T06:00:00Z');
    expect(fillDays({ '2026-12-13': 4, '2026-12-15': 1 }, 3, now)).toEqual([
      { day: '2026-12-13', count: 4 },
      { day: '2026-12-14', count: 0 },
      { day: '2026-12-15', count: 1 },
    ]);
  });

  it('startOfIndiaDay reads YYYY-MM-DD and refuses impossible dates', () => {
    expect(startOfIndiaDay('2026-12-15')?.toISOString()).toBe('2026-12-14T18:30:00.000Z');
    expect(startOfIndiaDay('2026-02-30')).toBeNull();
    expect(startOfIndiaDay('15-12-2026')).toBeNull();
  });

  it('sessionCutoff rounds down to the second', () => {
    expect(sessionCutoff(1_797_000_000_987).getTime()).toBe(1_797_000_000_000);
  });
});
