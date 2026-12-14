import { isAncestorOrSelf, pairKey, partnersOf } from '../treeGraph/graph.helpers';
import { GraphIndex } from '../treeGraph/graph.types';

export interface LinkProblem {
  status: 400 | 409;
  code: 'self_link' | 'duplicate' | 'loop' | 'max_parents';
}

export interface ExistingParentLink {
  parent: string;
  type: string;
}

/**
 * Checks a new parent → child link.
 * existing = the child's current parent links (any type).
 */
export function checkParentLink(
  ix: GraphIndex,
  parentId: string,
  childId: string,
  type: string,
  existing: ExistingParentLink[],
): LinkProblem | null {
  if (parentId === childId) return { status: 400, code: 'self_link' };
  if (existing.some((l) => String(l.parent) === parentId)) return { status: 409, code: 'duplicate' };
  // The child (or any of the child's descendants) becoming the parent's ancestor makes a loop.
  if (isAncestorOrSelf(ix, childId, parentId)) return { status: 409, code: 'loop' };
  if (type === 'biological' && existing.filter((l) => l.type === 'biological').length >= 2) {
    return { status: 409, code: 'max_parents' };
  }
  return null;
}

const PAST = ['divorced', 'separated'];

/**
 * The parent's current husband/wife/partner, used as the default other parent when linking a child.
 * Only when there is exactly one (divorced and separated partners don't count); otherwise null.
 */
export function defaultOtherParent(ix: GraphIndex, parentId: string): string | null {
  const current = partnersOf(ix, parentId).filter((p) => !PAST.includes(ix.partnership.get(pairKey(parentId, p))?.status ?? ''));
  return current.length === 1 ? current[0] : null;
}

/** Checks a new friendship. */
export function checkFriendship(ix: GraphIndex, a: string, b: string): LinkProblem | null {
  if (a === b) return { status: 400, code: 'self_link' };
  if ((ix.friends.get(a) ?? []).includes(b)) return { status: 409, code: 'duplicate' };
  return null;
}

/** Checks a new partnership. */
export function checkPartnership(ix: GraphIndex, a: string, b: string): LinkProblem | null {
  if (a === b) return { status: 400, code: 'self_link' };
  if (partnersOf(ix, a).includes(b)) return { status: 409, code: 'duplicate' };
  return null;
}

/** Partners are stored as a sorted pair so one pair has one key. */
export const sortedPair = (a: string, b: string): [string, string] => (String(a) < String(b) ? [a, b] : [b, a]);

/**
 * Order of brothers and sisters.
 * 1. Everyone is first put in their saved order (the number set by "Change order", or the order they were added).
 * 2. Children with a birth date then fill the places held by dated children, oldest first —
 *    so dated children are always in birth order, and children without a date keep the place they were given.
 * Same birth date (e.g. twins, or the same year only) → saved order decides.
 */
export function orderChildren<T extends { birthSort?: number | null; order?: number }>(children: T[]): T[] {
  const saved = children
    .map((c, i) => ({ c, i }))
    .sort((x, y) => (x.c.order ?? 0) - (y.c.order ?? 0) || x.i - y.i);
  const dated = saved
    .filter((e) => e.c.birthSort !== null && e.c.birthSort !== undefined)
    .sort((x, y) => (x.c.birthSort as number) - (y.c.birthSort as number) || (x.c.order ?? 0) - (y.c.order ?? 0) || x.i - y.i);
  let next = 0;
  return saved.map((e) => (e.c.birthSort !== null && e.c.birthSort !== undefined ? dated[next++].c : e.c));
}

export const RELATIONS = ['father', 'mother', 'spouse', 'son', 'daughter', 'brother', 'sister', 'friend'] as const;
export type Relation = (typeof RELATIONS)[number];

/** Default gender for the new person from the chosen relation ("spouse" follows the anchor). */
export function genderForRelation(relation: Relation, anchorGender?: string): string | null {
  switch (relation) {
    case 'father':
    case 'son':
    case 'brother':
      return 'male';
    case 'mother':
    case 'daughter':
    case 'sister':
      return 'female';
    case 'spouse':
      return anchorGender === 'male' ? 'female' : anchorGender === 'female' ? 'male' : null;
    default:
      return null;
  }
}
