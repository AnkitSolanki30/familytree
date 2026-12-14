import {
  branchIds,
  buildIndex,
  computeGenerations,
  familyFriendIds,
  friendsOf,
  isAncestorOrSelf,
  partnersOf,
  subGraph,
  unconnectedIds,
} from './graph.helpers';
import { F, sampleFamily } from './testFamily';

const ix = buildIndex(sampleFamily);
const sorted = (s: Iterable<string>) => [...s].sort();

describe('graph index', () => {
  it('ignores links to unknown people and keeps partner order', () => {
    const withBadLink = buildIndex({ ...sampleFamily, parentChild: [...sampleFamily.parentChild, { parent: 'ghost', child: F.arjun, type: 'biological' }] });
    expect(withBadLink.parents.get(F.arjun)).toEqual([F.suresh, F.anita]);
    expect(partnersOf(ix, F.suresh)).toEqual([F.rekha, F.anita]);
  });

  it('detects ancestors for loop checks', () => {
    expect(isAncestorOrSelf(ix, F.ramesh, F.aarav)).toBe(true);
    expect(isAncestorOrSelf(ix, F.aarav, F.ramesh)).toBe(false);
    expect(isAncestorOrSelf(ix, F.arjun, F.arjun)).toBe(true);
    // partners are not ancestors
    expect(isAncestorOrSelf(ix, F.priya, F.arjun)).toBe(false);
  });
});

describe('computeGenerations', () => {
  const gens = computeGenerations(ix);
  it('numbers generations from the oldest in each family', () => {
    expect(gens.get(F.shiv)).toBe(1);
    expect(gens.get(F.ramesh)).toBe(2);
    expect(gens.get(F.kamla)).toBe(2);
    expect(gens.get(F.suresh)).toBe(3);
    expect(gens.get(F.arjun)).toBe(4);
    expect(gens.get(F.priya)).toBe(4);
    expect(gens.get(F.sunita)).toBe(3);
    expect(gens.get(F.mohan)).toBe(2);
    expect(gens.get(F.aarav)).toBe(5);
  });

  it('gives a lone person generation 1', () => {
    expect(gens.get(F.guru)).toBe(1);
    expect(unconnectedIds(ix)).toEqual([F.guru]);
  });

  it('family friends are listed apart from unlinked relatives', () => {
    expect(familyFriendIds(ix)).toEqual([F.mitra, F.pandit]);
    expect(friendsOf(ix, F.arjun)).toEqual([F.mitra]);
    expect(friendsOf(ix, F.mitra)).toEqual([F.arjun]);
  });
});

describe('subGraph', () => {
  it('family view climbs the father line two steps and shows everyone below', () => {
    const { nodeIds, roots } = subGraph(ix, F.arjun, 'family', 4);
    expect(roots).toEqual([F.ramesh]);
    expect(sorted(nodeIds)).toEqual(
      sorted([F.ramesh, F.kamla, F.suresh, F.anita, F.rekha, F.meena, F.rajiv, F.dinesh, F.arjun, F.priya, F.kavya, F.neel, F.rohan, F.aarav]),
    );
  });

  it('family view with 2 rows shows parents and me', () => {
    const { nodeIds, roots } = subGraph(ix, F.arjun, 'family', 2);
    expect(roots).toEqual([F.suresh]);
    expect(nodeIds.has(F.anita)).toBe(true);
    expect(nodeIds.has(F.arjun)).toBe(true);
    expect(nodeIds.has(F.aarav)).toBe(false);
  });

  it('bigger family views climb further so every row is used', () => {
    // From Aarav (generation 5): 5 rows reach Shiv (generation 1).
    const { nodeIds, roots } = subGraph(ix, F.aarav, 'family', 5);
    expect(roots).toEqual([F.shiv]);
    expect(nodeIds.has(F.aarav)).toBe(true);
    expect(subGraph(ix, F.aarav, 'family', 4).roots).toEqual([F.ramesh]);
  });

  it('immediate view: parents, the person, spouse and children only', () => {
    const { nodeIds, roots } = subGraph(ix, F.arjun, 'immediate', 3);
    expect(sorted(nodeIds)).toEqual(sorted([F.suresh, F.anita, F.arjun, F.priya, F.aarav]));
    expect(roots).toEqual([F.suresh]);
    // No parents → starts from the person.
    expect(subGraph(ix, F.priya, 'immediate', 3).roots).toEqual([F.sunita]);
    expect(subGraph(ix, F.mohan, 'immediate', 3).roots).toEqual([F.mohan]);
  });

  it('pedigree shows only direct ancestors', () => {
    expect(sorted(subGraph(ix, F.arjun, 'pedigree', 3).nodeIds)).toEqual(sorted([F.arjun, F.suresh, F.anita, F.ramesh, F.kamla, F.mohan]));
    expect(subGraph(ix, F.arjun, 'pedigree', 4).nodeIds.has(F.shiv)).toBe(true);
  });

  it('descendants view shows partners and children', () => {
    expect(sorted(subGraph(ix, F.ramesh, 'descendants', 2).nodeIds)).toEqual(
      sorted([F.ramesh, F.kamla, F.suresh, F.anita, F.rekha, F.meena, F.rajiv, F.dinesh]),
    );
  });

  it('clamps generations to 2..8', () => {
    expect(subGraph(ix, F.ramesh, 'descendants', 0).nodeIds.has(F.arjun)).toBe(false);
    expect(subGraph(ix, F.shiv, 'descendants', 99).nodeIds.has(F.aarav)).toBe(true);
  });
});

describe('branchIds', () => {
  it("father's side has the paternal family but not the mother's", () => {
    const father = branchIds(ix, F.arjun, 'father');
    expect(father.has(F.rohan)).toBe(true);
    expect(father.has(F.shiv)).toBe(true);
    expect(father.has(F.mohan)).toBe(false);
    expect(father.has(F.arjun)).toBe(false);
    expect(father.has(F.anita)).toBe(false);
    expect(father.has(F.suresh)).toBe(true);
  });

  it("mother's side and spouse's side", () => {
    const mother = branchIds(ix, F.arjun, 'mother');
    expect(mother.has(F.mohan)).toBe(true);
    expect(mother.has(F.rohan)).toBe(false);
    expect(branchIds(ix, F.arjun, 'spouse').has(F.sunita)).toBe(true);
    expect(branchIds(ix, F.guru, 'father').size).toBe(0);
  });
});
