import { canRestore, daysLeftToRestore, pickNextOwner, planLimits, suggestTreeName } from './trees.helpers';

const DAY = 24 * 60 * 60 * 1000;

describe('trees helpers', () => {
  it('returns plan limits', () => {
    expect(planLimits('free')).toEqual({ people: 250, storageBytes: 2 * 1024 ** 3 });
    expect(planLimits('premium').people).toBeNull();
  });

  it('allows restore for 30 days only', () => {
    const now = Date.now();
    expect(canRestore(new Date(now - 29 * DAY), now)).toBe(true);
    expect(canRestore(new Date(now - 30 * DAY), now)).toBe(true);
    expect(canRestore(new Date(now - 31 * DAY), now)).toBe(false);
    expect(canRestore(null, now)).toBe(false);
    expect(daysLeftToRestore(new Date(now - 10 * DAY), now)).toBe(20);
  });

  it('suggests a tree name', () => {
    expect(suggestTreeName('Sharma')).toBe('Sharma Parivar');
    expect(suggestTreeName('  ')).toBe('My Family');
  });

  it('picks the longest-serving editor', () => {
    const members = [
      { id: 'v', role: 'VIEWER', joinedAt: '2020-01-01' },
      { id: 'e2', role: 'EDITOR', joinedAt: '2022-01-01' },
      { id: 'e1', role: 'EDITOR', joinedAt: '2021-01-01' },
    ];
    expect(pickNextOwner(members).id).toBe('e1');
    expect(pickNextOwner([{ role: 'VIEWER', joinedAt: '2020-01-01' }])).toBeNull();
  });
});
