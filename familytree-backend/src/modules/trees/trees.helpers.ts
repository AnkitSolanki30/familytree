import config from '../../config/config';

export interface PlanLimits {
  people: number | null;
  storageBytes: number | null;
}

/** Limits for a tree's plan. null = unlimited. */
export function planLimits(plan: string): PlanLimits {
  if (plan === 'premium') return { people: null, storageBytes: 50 * 1024 * 1024 * 1024 };
  return { people: config.limits.freePeoplePerTree, storageBytes: config.limits.freeStorageBytes };
}

export const RESTORE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** True while a deleted item can still be restored (30 days). */
export function canRestore(deletedAt: Date | string | null | undefined, now = Date.now()): boolean {
  if (!deletedAt) return false;
  return now - new Date(deletedAt).getTime() <= RESTORE_WINDOW_MS;
}

export function daysLeftToRestore(deletedAt: Date | string, now = Date.now()): number {
  return Math.max(0, Math.ceil((RESTORE_WINDOW_MS - (now - new Date(deletedAt).getTime())) / (24 * 60 * 60 * 1000)));
}

/** "Sharma" -> "Sharma Parivar" (onboarding suggestion). */
export function suggestTreeName(lastName: string): string {
  const clean = String(lastName ?? '').trim();
  return clean ? `${clean} Parivar` : 'My Family';
}

/** Longest-serving Editor gets ownership when an Owner's account is deleted. */
export function pickNextOwner<T extends { role: string; joinedAt: Date | string }>(members: T[]): T | null {
  const editors = members.filter((m) => m.role === 'EDITOR');
  if (!editors.length) return null;
  return editors.sort((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime())[0];
}
