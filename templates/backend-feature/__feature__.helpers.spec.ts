import { normaliseName } from './__feature__.helpers';

describe('__feature__ helpers', () => {
  it('normalises names', () => {
    expect(normaliseName('  Ram   Lal ')).toBe('Ram Lal');
  });
});
