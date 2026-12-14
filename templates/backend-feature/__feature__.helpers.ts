/**
 * Pure business rules for __feature__ (no database access) — unit-tested in __feature__.helpers.spec.ts.
 */
export function normaliseName(name: string): string {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}
