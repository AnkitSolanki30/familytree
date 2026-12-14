# 20 · Privacy & data rights

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 2 (self-management, removal requests 3; searchable 4) | MVP | Privacy | 20. PRIV |

Must comply with India's Digital Personal Data Protection Act, 2023 — legal review before launch.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| PRIV-01 | Tree visibility: Family only (default), Anyone with link (view only, living hidden), Searchable (P3) | MVP / P3 | 2 / 4 |
| PRIV-02 | Living people "Private" to anyone outside the tree — always on | MVP | 2 |
| PRIV-03 | Hide living people's birth dates from Viewers (age only) | MVP | 2 |
| PRIV-04 | Hide phone/email from all but Owner and the person (default on) | MVP | 2 |
| PRIV-05 | Per-person visibility; minors default "Owner & parents" | MVP | 2 |
| PRIV-06 | Living members manage their own profile | P2 | 3 |
| PRIV-07 | Download my data (ZIP within 48 h) | MVP | 2 |
| PRIV-08 | Delete my account (30-day grace; rules below) | MVP | 2 |
| PRIV-09 | Removal requests from anyone; 30-day handling | P2 | 3 |
| PRIV-10 | Consent log | MVP | 0 (sign-up), 2 (invites) |
| PRIV-11 | Essential-cookies-only banner | MVP | 2 |

## Design
One function `applyPrivacy(viewer, person)` (unit-tested) used by **every** read path: list, search, profile,
tree view, dashboard, events, exports, activity, AI. Living = marked living, or no death date and born < 100
years ago. Minors (< 18) never visible outside the tree.

## API
`GET/PUT /trees/current/privacy` (privacy.manage) · `PUT /people/:id/visibility` · `POST /users/me/export` ·
`DELETE /users/me` · `GET /public/trees/:linkToken` (Public, link visibility).

## Account deletion rules (PRIV-08)
Login and settings removed after 30 days; people the user created stay (trees they don't own); their own
person's contact details erased; trees they own follow TREE rules (ownership passes / deletion).

## Test cases
**Unit:** `applyPrivacy` matrix (role × living × minor × setting). **API:** every read endpoint checked with a
Viewer and a public-link visitor (no phone anywhere, living hidden, search excludes private names).
**Browser:** signed-out public link shows living people as "Private" cards.

## Status
- [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Legal review · [ ] Done
