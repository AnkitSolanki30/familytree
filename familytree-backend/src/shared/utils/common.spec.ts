import { buildMeta, escapeRegex, isValidObjectId, pick, readPageQuery, searchRegex } from './common';

describe('common utils', () => {
  it('escapes RegExp special characters', () => {
    expect(escapeRegex('a.b*c(d)')).toBe('a\\.b\\*c\\(d\\)');
    expect(() => searchRegex('(((')).not.toThrow();
    expect(searchRegex('ram').test('Ramesh')).toBe(true);
  });

  it('validates object ids', () => {
    expect(isValidObjectId('507f1f77bcf86cd799439011')).toBe(true);
    expect(isValidObjectId('not-an-id')).toBe(false);
    expect(isValidObjectId({ $gt: '' })).toBe(false);
  });

  it('picks only whitelisted keys', () => {
    expect(pick({ a: 1, b: 2, c: undefined } as any, ['a', 'c', 'x'])).toEqual({ a: 1 });
  });

  it('reads page query with limits and sort whitelist', () => {
    const q = readPageQuery({ page: '2', limit: '500', sortBy: '-hack' }, { size: 25, maxSize: 100, sortBy: '-_id' }, [
      'name',
    ]);
    expect(q).toEqual({ page: 2, limit: 100, skip: 100, sortBy: '-_id', search: '' });
    expect(readPageQuery({ sortBy: '-name' }, { size: 25, maxSize: 100, sortBy: '-_id' }, ['name']).sortBy).toBe(
      '-name',
    );
  });

  it('builds paging meta', () => {
    expect(buildMeta(1, 25, 51)).toEqual({ currentPage: 1, recordsPerPage: 25, totalRecords: 51, totalPages: 3 });
  });
});
