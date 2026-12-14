import { GPerson, Graph, GraphIndex, GPartnership } from './graph.types';

const push = (map: Map<string, string[]>, key: string, value: string) => {
  const list = map.get(key);
  if (list) {
    if (!list.includes(value)) list.push(value);
  } else map.set(key, [value]);
};

export const pairKey = (a: string, b: string) => [String(a), String(b)].sort().join('|');

/** Builds fast lookups of parents, children and partners. Links to unknown people are ignored. */
export function buildIndex(graph: Graph): GraphIndex {
  const persons = new Map(graph.persons.map((p) => [String(p._id), { ...p, _id: String(p._id) }]));
  const index: GraphIndex = { persons, parents: new Map(), children: new Map(), partners: new Map(), partnership: new Map(), friends: new Map() };
  for (const link of graph.parentChild) {
    const parent = String(link.parent);
    const child = String(link.child);
    if (!persons.has(parent) || !persons.has(child)) continue;
    push(index.parents, child, parent);
    push(index.children, parent, child);
  }
  const sorted = [...graph.partnerships].sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
  for (const p of sorted) {
    const [a, b] = p.partners.map(String);
    if (!persons.has(a) || !persons.has(b)) continue;
    push(index.partners, a, b);
    push(index.partners, b, a);
    index.partnership.set(pairKey(a, b), p);
  }
  for (const f of graph.friendships ?? []) {
    const [a, b] = f.people.map(String);
    if (!persons.has(a) || !persons.has(b)) continue;
    push(index.friends, a, b);
    push(index.friends, b, a);
  }
  return index;
}

export const parentsOf = (ix: GraphIndex, id: string) => ix.parents.get(id) ?? [];
export const childrenOf = (ix: GraphIndex, id: string) => ix.children.get(id) ?? [];
export const partnersOf = (ix: GraphIndex, id: string) => ix.partners.get(id) ?? [];

/** Ancestors with their distance (self = 0). */
export function ancestorDepths(ix: GraphIndex, id: string, maxDepth = 25): Map<string, number> {
  const depths = new Map<string, number>([[id, 0]]);
  let frontier = [id];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth += 1) {
    const next: string[] = [];
    for (const person of frontier) {
      for (const parent of parentsOf(ix, person)) {
        if (!depths.has(parent)) {
          depths.set(parent, depth);
          next.push(parent);
        }
      }
    }
    frontier = next;
  }
  return depths;
}

/** Descendants with their distance (self = 0). */
export function descendantDepths(ix: GraphIndex, id: string, maxDepth = 25): Map<string, number> {
  const depths = new Map<string, number>([[id, 0]]);
  let frontier = [id];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth += 1) {
    const next: string[] = [];
    for (const person of frontier) {
      for (const child of childrenOf(ix, person)) {
        if (!depths.has(child)) {
          depths.set(child, depth);
          next.push(child);
        }
      }
    }
    frontier = next;
  }
  return depths;
}

/** True when `ancestorId` is `personId` or one of their ancestors (used to block loops). */
export function isAncestorOrSelf(ix: GraphIndex, ancestorId: string, personId: string): boolean {
  return ancestorDepths(ix, personId).has(ancestorId);
}

/**
 * Generation numbers: 1 = oldest generation in each connected family.
 * Children are one below their parents; partners share a generation.
 */
export function computeGenerations(ix: GraphIndex): Map<string, number> {
  const level = new Map<string, number>();
  const result = new Map<string, number>();
  for (const start of ix.persons.keys()) {
    if (level.has(start)) continue;
    const component: string[] = [];
    level.set(start, 0);
    const queue = [start];
    while (queue.length) {
      const id = queue.shift();
      component.push(id);
      const here = level.get(id);
      const visit = (other: string, value: number) => {
        if (!level.has(other)) {
          level.set(other, value);
          queue.push(other);
        }
      };
      parentsOf(ix, id).forEach((p) => visit(p, here - 1));
      childrenOf(ix, id).forEach((c) => visit(c, here + 1));
      partnersOf(ix, id).forEach((p) => visit(p, here));
    }
    const min = Math.min(...component.map((id) => level.get(id)));
    component.forEach((id) => result.set(id, level.get(id) - min + 1));
  }
  return result;
}

export const friendsOf = (ix: GraphIndex, id: string) => ix.friends.get(id) ?? [];

const hasFamilyLinks = (ix: GraphIndex, id: string) =>
  parentsOf(ix, id).length > 0 || childrenOf(ix, id).length > 0 || partnersOf(ix, id).length > 0;

/** Relatives with no parent, child or partner links yet ("Not linked"). Family friends are listed separately. */
export function unconnectedIds(ix: GraphIndex): string[] {
  return [...ix.persons.keys()].filter((id) => !hasFamilyLinks(ix, id) && !ix.persons.get(id)?.isFamilyFriend);
}

/** Family friends who are not also part of the family (they are shown beside the tree, not in it). */
export function familyFriendIds(ix: GraphIndex): string[] {
  return [...ix.persons.keys()].filter((id) => ix.persons.get(id)?.isFamilyFriend && !hasFamilyLinks(ix, id));
}

const preferredParent = (ix: GraphIndex, id: string): string | undefined => {
  const parents = parentsOf(ix, id);
  return parents.find((p) => ix.persons.get(p)?.gender === 'male') ?? parents[0];
};

/** 'immediate' = parents, the person, their spouse(s) and children only (Home "Your family"). */
export type ViewMode = 'family' | 'pedigree' | 'descendants' | 'immediate';

export interface SubGraph {
  nodeIds: Set<string>;
  roots: string[];
}

/** Descendants of `roots` down to `levels` generations below them, with partners and the partners' children. */
function expandDown(ix: GraphIndex, roots: string[], levels: number): Set<string> {
  const nodes = new Set<string>();
  const expanded = new Set<string>();
  let frontier: string[] = [];
  for (const root of roots) {
    nodes.add(root);
    expanded.add(root);
    frontier.push(root);
    partnersOf(ix, root).forEach((p) => nodes.add(p));
  }
  for (let depth = 1; depth <= levels && frontier.length; depth += 1) {
    const next: string[] = [];
    for (const person of frontier) {
      const family = [person, ...partnersOf(ix, person)];
      for (const parent of family) {
        for (const child of childrenOf(ix, parent)) {
          if (expanded.has(child)) continue;
          expanded.add(child);
          nodes.add(child);
          next.push(child);
          partnersOf(ix, child).forEach((p) => nodes.add(p));
        }
      }
    }
    frontier = next;
  }
  return nodes;
}

/**
 * The people to draw for a view.
 *  - family: from the focus, climb up to 2 generations on the father's line, then everyone below that ancestor
 *  - pedigree: the focus and their direct ancestors
 *  - descendants: the focus, partners and everyone below them
 * `generations` = number of rows (2–8).
 */
/** Largest number of generations a view can show. */
export const MAX_GENERATIONS = 30;

export function subGraph(ix: GraphIndex, focusId: string, mode: ViewMode, generations: number): SubGraph {
  const rows = Math.min(Math.max(generations, 2), MAX_GENERATIONS);
  if (mode === 'pedigree') {
    const ancestors = ancestorDepths(ix, focusId, rows - 1);
    return { nodeIds: new Set(ancestors.keys()), roots: [focusId] };
  }
  if (mode === 'immediate') {
    // One generation up, one down: parents, the person, their spouse(s) and their children — nobody else.
    const nodeIds = new Set<string>([focusId, ...parentsOf(ix, focusId), ...partnersOf(ix, focusId), ...childrenOf(ix, focusId)]);
    const parents = parentsOf(ix, focusId);
    return { nodeIds, roots: [preferredParent(ix, focusId) ?? parents[0] ?? focusId] };
  }
  if (mode === 'descendants') {
    return { nodeIds: expandDown(ix, [focusId], rows - 1), roots: [focusId] };
  }
  let root = focusId;
  // Climb up to 2 generations (fewer for small views). Bigger views climb further: as many rows as are
  // left after the focus person's own descendants, so a view of all generations reaches the top ancestor.
  const below = Math.max(0, ...descendantDepths(ix, focusId, rows).values());
  const up = Math.max(Math.min(2, rows - 1), rows - 1 - below);
  for (let i = 0; i < up; i += 1) {
    const parent = preferredParent(ix, root);
    if (!parent) break;
    root = parent;
  }
  const climbed = ancestorDepths(ix, focusId).get(root) ?? 0;
  const nodes = expandDown(ix, [root], rows - 1);
  // Always include the focus and its own parents, even when the father's line was chosen.
  nodes.add(focusId);
  if (climbed >= 1) parentsOf(ix, focusId).forEach((p) => nodes.add(p));
  return { nodeIds: nodes, roots: [root] };
}

export type Side = 'father' | 'mother' | 'spouse';

/** Everyone on one side of my family: the side's anchor, their ancestors, all their descendants and partners. */
export function branchIds(ix: GraphIndex, meId: string, side: Side): Set<string> {
  const parents = parentsOf(ix, meId);
  let anchor: string | undefined;
  if (side === 'spouse') anchor = partnersOf(ix, meId)[0];
  else {
    const wanted = side === 'father' ? 'male' : 'female';
    anchor = parents.find((p) => ix.persons.get(p)?.gender === wanted);
    if (!anchor && parents.length === 2) anchor = side === 'father' ? parents[0] : parents[1];
  }
  const result = new Set<string>();
  if (!anchor) return result;
  for (const ancestor of ancestorDepths(ix, anchor).keys()) {
    for (const desc of descendantDepths(ix, ancestor).keys()) {
      result.add(desc);
      partnersOf(ix, desc).forEach((p) => result.add(p));
    }
  }
  if (side !== 'spouse') {
    result.delete(meId);
    // My other parent belongs to the other side.
    parents.filter((p) => p !== anchor).forEach((p) => result.delete(p));
  }
  return result;
}

export function partnershipBetween(ix: GraphIndex, a: string, b: string): GPartnership | undefined {
  return ix.partnership.get(pairKey(a, b));
}

export const displayName = (p: Pick<GPerson, 'firstName' | 'middleName' | 'lastName'>) =>
  [p?.firstName, p?.middleName, p?.lastName].filter(Boolean).join(' ');
