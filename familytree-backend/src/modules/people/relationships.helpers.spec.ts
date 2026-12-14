import { buildIndex } from '../treeGraph/graph.helpers';
import { F, sampleFamily } from '../treeGraph/testFamily';
import { checkParentLink, checkPartnership, defaultOtherParent, genderForRelation, orderChildren, sortedPair } from './relationships.helpers';

const ix = buildIndex(sampleFamily);

describe('checkParentLink', () => {
  it('blocks linking a person to themselves', () => {
    expect(checkParentLink(ix, F.arjun, F.arjun, 'biological', [])).toEqual({ status: 400, code: 'self_link' });
  });

  it('blocks duplicates', () => {
    expect(checkParentLink(ix, F.suresh, F.arjun, 'adopted', [{ parent: F.suresh, type: 'biological' }])?.code).toBe('duplicate');
  });

  it('blocks direct and deep loops', () => {
    expect(checkParentLink(ix, F.arjun, F.suresh, 'biological', [])?.code).toBe('loop');
    expect(checkParentLink(ix, F.aarav, F.shiv, 'biological', [])?.code).toBe('loop');
  });

  it('does not count partners as ancestors', () => {
    expect(checkParentLink(ix, F.priya, F.kavya, 'adopted', [])).toBeNull();
  });

  it('allows at most two biological parents', () => {
    const two = [
      { parent: F.suresh, type: 'biological' },
      { parent: F.anita, type: 'biological' },
    ];
    expect(checkParentLink(ix, F.dinesh, F.arjun, 'biological', two)?.code).toBe('max_parents');
    expect(checkParentLink(ix, F.dinesh, F.arjun, 'adopted', two)).toBeNull();
  });
});

describe('partnerships and ordering', () => {
  it('checks partnerships', () => {
    expect(checkPartnership(ix, F.arjun, F.arjun)?.code).toBe('self_link');
    expect(checkPartnership(ix, F.arjun, F.priya)?.code).toBe('duplicate');
    expect(checkPartnership(ix, F.dinesh, F.sunita)).toBeNull();
    expect(sortedPair('b', 'a')).toEqual(['a', 'b']);
  });

  it('dated children are always in birth order; undated keep the place they were given', () => {
    const kids = [
      { n: 'undated-first', birthSort: null, order: 0 },
      { n: 'born-1996', birthSort: 19960000, order: 1 },
      { n: 'undated-middle', birthSort: null, order: 2 },
      { n: 'born-1992', birthSort: 19920000, order: 3 },
      { n: 'undated-last', birthSort: null, order: 4 },
    ];
    expect(orderChildren(kids).map((k) => k.n)).toEqual(['undated-first', 'born-1992', 'undated-middle', 'born-1996', 'undated-last']);
  });

  it('all dated → birth order; none dated → saved order; same date → saved order', () => {
    const dated = [
      { n: 'c', birthSort: 19990000, order: 0 },
      { n: 'a', birthSort: 19900000, order: 1 },
      { n: 'b', birthSort: 19950000, order: 2 },
    ];
    expect(orderChildren(dated).map((k) => k.n)).toEqual(['a', 'b', 'c']);
    const undated = [
      { n: 'x', birthSort: null, order: 2 },
      { n: 'y', birthSort: null, order: 0 },
      { n: 'z', birthSort: undefined, order: 1 },
    ];
    expect(orderChildren(undated).map((k) => k.n)).toEqual(['y', 'z', 'x']);
    const twins = [
      { n: 'twin-b', birthSort: 20000101, order: 1 },
      { n: 'twin-a', birthSort: 20000101, order: 0 },
    ];
    expect(orderChildren(twins).map((k) => k.n)).toEqual(['twin-a', 'twin-b']);
  });

  it('gender defaults from relation', () => {
    expect(genderForRelation('father')).toBe('male');
    expect(genderForRelation('daughter')).toBe('female');
    expect(genderForRelation('spouse', 'male')).toBe('female');
    expect(genderForRelation('spouse', 'other')).toBeNull();
  });
});

describe('defaultOtherParent', () => {
  it('is the one current spouse; divorced partners do not count', () => {
    expect(defaultOtherParent(ix, F.arjun)).toBe(F.priya);
    expect(defaultOtherParent(ix, F.priya)).toBe(F.arjun);
    // Suresh: divorced from Rekha, married to Anita.
    expect(defaultOtherParent(ix, F.suresh)).toBe(F.anita);
    expect(defaultOtherParent(ix, F.rekha)).toBeNull();
    expect(defaultOtherParent(ix, F.dinesh)).toBeNull();
  });

  it('two current partners → no default', () => {
    const two = buildIndex({
      ...sampleFamily,
      partnerships: [...sampleFamily.partnerships, { partners: [F.arjun, F.kavya], status: 'partner' }],
    });
    expect(defaultOtherParent(two, F.arjun)).toBeNull();
  });
});
