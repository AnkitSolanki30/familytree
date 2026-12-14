# 24 · Platform admin panel

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 2 (queues, support access, lists, plans 3) | MVP | Not designed yet — design before Phase 2 | 24. ADM |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| ADM-01 | Dashboard: sign-ups/day, active users, trees, people, storage, paid trees, revenue | MVP | 2 |
| ADM-02 | Users: search, view, block/unblock, force sign-out; no tree content without support access | MVP | 2 |
| ADM-03 | Trees: search, size, plan, owner; extend plan; legal ownership transfer | MVP | 2 |
| ADM-04 | Removal/abuse request queue with 30-day tracking | P2 | 3 |
| ADM-05 | Owner-granted 24 h support access; every admin view logged | P2 | 3 |
| ADM-06 | Manage reference lists (kinship terms, gotra suggestions, festivals, history, templates) | P2 | 3 |
| ADM-07 | Plans, prices, coupons | P2 | 3 |
| ADM-08 | Admin roles (Super admin, Support, Finance); all admin actions audited | MVP | 2 |

## Design
Separate route area `/admin` (frontend `modules/SuperAdminModule/`, backend `modules/admin*` with
`AdminGuard`), separate sign-in requiring two-step verification. Boot script seeds the first Super admin from
`DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD` and fails clearly if missing in production.

## Test cases
**API:** every admin route refuses normal users (403); audit row per action; no tree data without support grant.

## Status
- [ ] Design · [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
