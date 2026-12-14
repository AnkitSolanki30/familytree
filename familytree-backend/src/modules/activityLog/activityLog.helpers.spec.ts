import mongoose from 'mongoose';
import { diffChanges } from './activityLog.helpers';

describe('diffChanges', () => {
  it('lists only changed fields', () => {
    expect(diffChanges({ name: 'A', notes: 'x' }, { name: 'B', notes: 'x' }, ['name', 'notes'])).toEqual([
      { field: 'name', from: 'A', to: 'B' },
    ]);
  });

  it('compares nested objects leaf by leaf', () => {
    const before = { birth: { date: { year: 1943, accuracy: 'exact' }, place: 'Jaipur' } };
    const after = { birth: { date: { year: 1942, accuracy: 'exact' }, place: 'Jaipur' } };
    expect(diffChanges(before, after, ['birth'])).toEqual([{ field: 'birth.date.year', from: 1943, to: 1942 }]);
  });

  it('treats undefined, null and empty string as the same', () => {
    expect(diffChanges({ a: undefined }, { a: '' }, ['a'])).toEqual([]);
    expect(diffChanges({ a: null }, { a: 'x' }, ['a'])).toEqual([{ field: 'a', from: null, to: 'x' }]);
  });

  it('normalises dates and object ids', () => {
    const id = new mongoose.Types.ObjectId();
    expect(diffChanges({ p: id }, { p: String(id) }, ['p'])).toEqual([]);
    expect(diffChanges({ d: new Date('2020-01-01') }, { d: new Date('2020-01-01') }, ['d'])).toEqual([]);
  });

  it('records added and removed nested keys', () => {
    expect(diffChanges({ death: null }, { death: { place: 'Jaipur' } }, ['death'])).toEqual([
      { field: 'death.place', from: null, to: 'Jaipur' },
    ]);
  });
});
