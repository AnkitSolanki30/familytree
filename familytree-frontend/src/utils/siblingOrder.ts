/**
 * Order of brothers and sisters — same rule as the server (relationships.helpers.ts › orderChildren):
 * everyone keeps their saved place, then children with a birth date fill the dated places oldest first.
 */
export interface Orderable {
  _id: string;
  birthSort?: number | null;
  order?: number;
}

const hasDate = (c: Orderable) => c.birthSort !== null && c.birthSort !== undefined;

export function arrangeSiblings<T extends Orderable>(children: T[]): T[] {
  const saved = children.map((c, i) => ({ c, i })).sort((x, y) => (x.c.order ?? 0) - (y.c.order ?? 0) || x.i - y.i);
  const dated = saved
    .filter((e) => hasDate(e.c))
    .sort((x, y) => (x.c.birthSort as number) - (y.c.birthSort as number) || (x.c.order ?? 0) - (y.c.order ?? 0) || x.i - y.i);
  let next = 0;
  return saved.map((e) => (hasDate(e.c) ? dated[next++].c : e.c));
}

/** Two dated children with different dates can't swap: birth order wins. */
export function canSwap(list: Orderable[], index: number, step: -1 | 1): boolean {
  const other = index + step;
  if (other < 0 || other >= list.length) return false;
  const a = list[index];
  const b = list[other];
  return !(hasDate(a) && hasDate(b) && a.birthSort !== b.birthSort);
}

/** Swaps two places and re-applies the rule. Returns the new order. */
export function moveSibling<T extends Orderable>(list: T[], index: number, step: -1 | 1): T[] {
  if (!canSwap(list, index, step)) return list;
  const next = list.map((c, i) => ({ ...c, order: i }));
  const other = index + step;
  next[index].order = other;
  next[other].order = index;
  return arrangeSiblings(next).map((c, i) => ({ ...c, order: i }));
}
