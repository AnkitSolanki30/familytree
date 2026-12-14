# 09 · Home dashboard

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (hints/on-this-day in 3) | MVP | Home dashboard | 9. HOME |

## Summary
Landing page after sign-in: a snapshot of the tree and what needs attention.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| HOME-01 | Greeting with name and today's date | MVP | 1 |
| HOME-02 | Stat tiles: people (+ this month), generations (+ earliest year), photos & stories, members (+ pending invites) | MVP | 1 (people, generations, members), 2 (photos, invites) |
| HOME-03 | Mini tree (3 generations around me) + "Open full tree" | MVP | 1 |
| HOME-04 | Up to 3 suggested next steps from gaps in the tree | MVP | 1 |
| HOME-05 | Recent activity (last 5) | MVP | 1 |
| HOME-06 | Coming up: next 3 birthdays/anniversaries/death anniversaries | MVP | 1 (computed), 2 (calendar link) |
| HOME-07 | Hints card | P2 | 3 |
| HOME-08 | On this day | P2 | 3 |
| HOME-09 | Quick actions: Add person (Import GEDCOM in 2) | MVP | 1 |

## API
`GET /dashboard` (people.view) → `{ stats, suggestions[], recentActivity[], upcoming[] }`.

## Business rules
1. Suggestions order: missing parents for gen 1–2 people, adults (21+) without a partner, (Phase 2) adults with a phone not invited.
2. Upcoming needs day + month: birthdays of living people, anniversaries of married couples both living, death anniversaries.
3. Leap-day birthdays show on 28 Feb in non-leap years.
4. Hidden content never appears (Phase 2 privacy).

## Test cases
**Unit:** suggestions generator; upcoming dates incl. year wrap (Dec → Jan) and 29 Feb.
**API:** new tree with only me → stats 1/1/…, first suggestion "Add your parents"; activity limited to 5.
**Component:** tiles, empty states, suggestion links go to the add-person form prefilled.
**Browser:** new user after Skip sees "Add your parents"; clicking it opens the form with relation Father.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 1 done — photos/invites tiles in Phase 2, hints and on-this-day in Phase 3


## Note (Phase 1 update)
"Your family" mini tree uses `GET /tree-view?mode=immediate&focus=<me>`: only parents, me, my spouse(s) and my children (one generation up and one down; no grandparents, siblings, cousins or other branches).
