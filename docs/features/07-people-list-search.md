# 07 · People list & global search

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (bulk/fuzzy 3, saved views 4) | MVP | People list; top bar search | 7. LIST |

## Summary
A sortable, filterable table of everyone in the tree, plus a Ctrl/Cmd+K search box in the top bar.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| LIST-01 | Columns: select, name + avatar, relation to you, born, died/Living, place, generation, completeness | MVP | 1 ("managed by" in 3) |
| LIST-02 | Filters: name, branch (father's/mother's/spouse's side), generation, living, gotra, missing info, unconnected | MVP | 1 |
| LIST-03 | Sort: name, birth date, generation, last edited | MVP | 1 |
| LIST-04 | Pagination 25 (50/100) | MVP | 1 |
| LIST-05 | Bulk actions | P2 | 3 |
| LIST-06 | Summary: total, living, deceased | MVP | 1 |
| LIST-07 | Global search Ctrl/Cmd+K; grouped results; keyboard navigation | MVP | 1 (people), 3 (all types) |
| LIST-08 | Match English + regional names, nicknames; fuzzy spelling | MVP / P2 | 1 (contains/prefix), 3 (fuzzy) |
| LIST-09 | Saved filter views | P3 | 4 |
| — | Recently deleted (bin) tab with Restore | MVP | 1 |

## API
| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | /people?page&limit&search&branch&generation&living&gotra&missing&unconnected&circle(family\|friends)&sortBy | people.view | `meta` on page 1 + `summary { total, living, deceased }` |
| GET | /people/search?q= | people.view | top 8 `{ _id, name, years, relationToMe }`, < 300 ms |
| GET | /people/options?q= | people.view | for pickers (other parent, link to someone) |

`branch`: father|mother|spouse. `missing`: birthDate|parents|gender. Sort keys whitelisted: `name`,
`birthSort`, `generation`, `updatedAt` (generation sort done in memory on the graph).

## Business rules
1. Search is escaped (`searchRegex`) and limited to 100 chars.
2. Filter keys whitelisted; unknown keys ignored.
3. Relation and generation come from the tree graph helpers (one graph load per request).
4. Privacy (Phase 2): hidden people show as "Private" and are not searchable by name.

## Test cases
**API:** paging + meta only on page 1; each filter; combined filters; sort whitelist; search by first, last,
regional (Devanagari) and nickname; regex characters safe; summary counts; other tree never included.
**Component:** filters update the query; search debounce 500 ms; empty state; pagination.
**Browser:** filter Living + Generation 3; Ctrl+K "ram" → Ramesh, Enter opens profile; restore from bin.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 1 done
