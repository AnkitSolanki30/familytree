import { ancestorDepths, parentsOf, partnersOf, partnershipBetween } from './graph.helpers';
import { GraphIndex } from './graph.types';

type Gender = 'male' | 'female' | 'other' | 'unknown';

const pick = (gender: Gender, male: string, female: string, neutral: string) =>
  gender === 'male' ? male : gender === 'female' ? female : neutral;

const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const TIMES = ['', 'once', 'twice', 'three times', 'four times', 'five times'];

const cap = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text);
const greats = (n: number) => 'great-'.repeat(Math.max(0, n));

export interface BloodRelation {
  up: number; // steps from A up to the common ancestor
  down: number; // steps from the common ancestor down to B
  half: boolean;
}

/** Closest blood relationship between A and B through a common ancestor, or null. */
export function bloodRelation(ix: GraphIndex, a: string, b: string): BloodRelation | null {
  const fromA = ancestorDepths(ix, a, 12);
  const fromB = ancestorDepths(ix, b, 12);
  let best: BloodRelation | null = null;
  for (const [ancestor, up] of fromA) {
    const down = fromB.get(ancestor);
    if (down === undefined) continue;
    if (!best || up + down < best.up + best.down || (up + down === best.up + best.down && Math.max(up, down) < Math.max(best.up, best.down))) {
      best = { up, down, half: false };
    }
  }
  if (best && best.up === 1 && best.down === 1) {
    const shared = parentsOf(ix, a).filter((p) => parentsOf(ix, b).includes(p));
    best.half = shared.length === 1 && parentsOf(ix, a).length + parentsOf(ix, b).length > 2;
  }
  return best;
}

/** English name of a blood relationship from A's point of view, for a target of the given gender. */
export function bloodLabel(rel: BloodRelation, gender: Gender): string {
  const { up, down } = rel;
  if (up === 0 && down === 0) return 'you';
  if (up === 0) {
    const child = pick(gender, 'son', 'daughter', 'child');
    if (down === 1) return child;
    const grand = pick(gender, 'grandson', 'granddaughter', 'grandchild');
    return `${greats(down - 2)}${grand}`;
  }
  if (down === 0) {
    if (up === 1) return pick(gender, 'father', 'mother', 'parent');
    return `${greats(up - 2)}${pick(gender, 'grandfather', 'grandmother', 'grandparent')}`;
  }
  if (up === 1 && down === 1) {
    const sibling = pick(gender, 'brother', 'sister', 'sibling');
    return rel.half ? `half-${sibling}` : sibling;
  }
  if (up === 1) {
    const nephew = pick(gender, 'nephew', 'niece', "sibling's child");
    if (down === 2) return nephew;
    return `${greats(down - 3)}grand-${nephew}`;
  }
  if (down === 1) {
    const uncle = pick(gender, 'uncle', 'aunt', "parent's sibling");
    return `${greats(up - 2)}${uncle}`;
  }
  const degree = Math.min(up, down) - 1;
  const removed = Math.abs(up - down);
  const ordinal = ORDINALS[degree] ?? `${degree}th`;
  const times = removed ? ` ${TIMES[removed] ?? `${removed} times`} removed` : '';
  return `${ordinal} cousin${times}`;
}

const spouseWord = (gender: Gender, status?: string) => {
  const word = pick(gender, 'husband', 'wife', 'partner');
  return status === 'divorced' || status === 'separated' ? `ex-${word}` : word;
};

/**
 * How `toId` is related to `fromId`, in plain English ("First cousin", "Father-in-law").
 * Uses blood first, then one marriage step on either side.
 */
export function relationLabel(ix: GraphIndex, fromId: string, toId: string): string {
  const target = ix.persons.get(toId);
  if (!ix.persons.has(fromId) || !target) return 'Not related in this tree';
  if (fromId === toId) return 'You';
  const gender = target.gender as Gender;

  const blood = bloodRelation(ix, fromId, toId);
  if (blood) return cap(bloodLabel(blood, gender));

  // My partner
  if (partnersOf(ix, fromId).includes(toId)) {
    return cap(spouseWord(gender, partnershipBetween(ix, fromId, toId)?.status));
  }

  // Partner of my blood relative
  for (const partner of partnersOf(ix, toId)) {
    const rel = bloodRelation(ix, fromId, partner);
    if (!rel || partner === fromId) continue;
    if (rel.up === 0 && rel.down === 1) return cap(pick(gender, 'son-in-law', 'daughter-in-law', 'child-in-law'));
    if (rel.up === 0 && rel.down === 2) return cap(pick(gender, 'grandson-in-law', 'granddaughter-in-law', 'grandchild-in-law'));
    if (rel.up === 1 && rel.down === 1) return cap(pick(gender, 'brother-in-law', 'sister-in-law', 'sibling-in-law'));
    if (rel.up >= 2 && rel.down === 1) return cap(`${greats(rel.up - 2)}${pick(gender, 'uncle', 'aunt', "parent's sibling")} (by marriage)`);
    if (rel.down === 0 && rel.up >= 1) {
      return cap(rel.up === 1 ? pick(gender, 'step-father', 'step-mother', 'step-parent') : `${bloodLabel(rel, 'unknown')}'s ${spouseWord(gender)}`);
    }
    const relGender = ix.persons.get(partner)?.gender as Gender;
    return cap(`${bloodLabel(rel, relGender)}'s ${spouseWord(gender, partnershipBetween(ix, partner, toId)?.status)}`);
  }

  // Blood relative of my partner
  for (const partner of partnersOf(ix, fromId)) {
    const rel = bloodRelation(ix, partner, toId);
    if (!rel) continue;
    const partnerWord = spouseWord(ix.persons.get(partner)?.gender as Gender);
    if (rel.up === 1 && rel.down === 0) return cap(pick(gender, 'father-in-law', 'mother-in-law', 'parent-in-law'));
    if (rel.up === 1 && rel.down === 1) return cap(pick(gender, 'brother-in-law', 'sister-in-law', 'sibling-in-law'));
    if (rel.up === 0 && rel.down === 1) return cap(pick(gender, 'stepson', 'stepdaughter', 'stepchild'));
    return cap(`${partnerWord}'s ${bloodLabel(rel, gender)}`);
  }

  return 'Related by marriage';
}

/** Like relationLabel, but answers "Not related in this tree" when there is no path at all. */
export function relationOrNone(ix: GraphIndex, fromId: string, toId: string): string {
  const label = relationLabel(ix, fromId, toId);
  if (label === 'Not related in this tree') return friendLabel(ix, fromId, toId) ?? label;
  if (label !== 'Related by marriage') return label;
  // Check there is any path through parents, children or partners.
  const seen = new Set([fromId]);
  const queue = [fromId];
  while (queue.length) {
    const id = queue.shift();
    if (id === toId) return label;
    for (const next of [...(ix.parents.get(id) ?? []), ...(ix.children.get(id) ?? []), ...(ix.partners.get(id) ?? [])]) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return friendLabel(ix, fromId, toId) ?? 'Not related in this tree';
}

/** "Friend" when the two are linked as friends, "Family friend" for anyone marked as a friend of the family. */
function friendLabel(ix: GraphIndex, fromId: string, toId: string): string | null {
  if (!ix.persons.has(fromId) || !ix.persons.has(toId)) return null;
  if ((ix.friends.get(fromId) ?? []).includes(toId)) return 'Friend';
  if (ix.persons.get(toId)?.isFamilyFriend) return 'Family friend';
  return null;
}
