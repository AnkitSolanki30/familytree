import { IChange } from './model/activityLog.model';

const isPlainObject = (v: any) =>
  v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !v?._bsontype;

const normalise = (v: any): any => {
  if (v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString();
  if (v?._bsontype === 'ObjectId' || v?.constructor?.name === 'ObjectId') return String(v);
  if (Array.isArray(v)) return v.map(normalise);
  return v;
};

const getPath = (obj: any, path: string) => path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);

/** Expands nested objects into dotted leaf paths: { birth: { date: { year } } } -> ['birth.date.year'] */
function leafPaths(obj: any, prefix = ''): string[] {
  if (!isPlainObject(obj)) return prefix ? [prefix] : [];
  return Object.keys(obj).flatMap((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return isPlainObject(obj[key]) ? leafPaths(obj[key], path) : [path];
  });
}

/**
 * Field-level differences between two versions of a record, limited to `fields`
 * (top-level names; nested objects are compared leaf by leaf).
 */
export function diffChanges(before: any, after: any, fields: string[]): IChange[] {
  const changes: IChange[] = [];
  for (const field of fields) {
    const b = getPath(before, field);
    const a = getPath(after, field);
    if (isPlainObject(b) || isPlainObject(a)) {
      const sidePaths = (v: any) => (isPlainObject(v) ? leafPaths(v, field) : v == null ? [] : [field]);
      const paths = Array.from(new Set([...sidePaths(b), ...sidePaths(a)]));
      for (const path of paths) {
        const from = normalise(getPath(before, path));
        const to = normalise(getPath(after, path));
        if (JSON.stringify(from) !== JSON.stringify(to)) changes.push({ field: path, from, to });
      }
      continue;
    }
    const from = normalise(b);
    const to = normalise(a);
    if (JSON.stringify(from) !== JSON.stringify(to)) changes.push({ field, from, to });
  }
  return changes;
}
