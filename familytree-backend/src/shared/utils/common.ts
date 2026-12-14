import mongoose from 'mongoose';

/** Escapes text so it can be used safely inside a RegExp. */
export function escapeRegex(text: string): string {
  return String(text ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Case-insensitive "contains" RegExp built from user text (always escaped). */
export function searchRegex(text: string): RegExp {
  return new RegExp(escapeRegex(text.trim()), 'i');
}

export function isValidObjectId(id: unknown): boolean {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && /^[a-f\d]{24}$/i.test(id);
}

export function toObjectId(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/** Returns only the whitelisted keys of an object (use before $set or as a query filter). */
export function pick<T extends object>(source: T, keys: string[]): Partial<T> {
  const result: Partial<T> = {};
  if (!source) return result;
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

export interface PageQuery {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  search: string;
}

/** Reads ?page=&limit=&sortBy=&search= with safe defaults and limits. */
export function readPageQuery(
  query: Record<string, any>,
  defaults: { size: number; maxSize: number; sortBy: string },
  allowedSort: string[] = [],
): PageQuery {
  const page = Math.max(parseInt(query?.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query?.limit, 10) || defaults.size, 1), defaults.maxSize);
  const requestedSort = typeof query?.sortBy === 'string' ? query.sortBy : '';
  const sortField = requestedSort.replace(/^-/, '');
  const sortBy = allowedSort.includes(sortField) ? requestedSort : defaults.sortBy;
  const search = typeof query?.search === 'string' ? query.search.slice(0, 100) : '';
  return { page, limit, skip: (page - 1) * limit, sortBy, search };
}

export interface PageMeta {
  currentPage: number;
  recordsPerPage: number;
  totalRecords: number;
  totalPages: number;
}

export function buildMeta(page: number, limit: number, totalRecords: number): PageMeta {
  return {
    currentPage: page,
    recordsPerPage: limit,
    totalRecords,
    totalPages: Math.ceil(totalRecords / limit),
  };
}
