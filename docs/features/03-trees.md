# 03 · Trees

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (TREE-08 in 3) | MVP | Top bar tree switcher, Settings › This tree | 3. TREE |

## Summary
A user can own or join several trees and switch between them. The Owner manages the tree's name,
home person, ownership and deletion.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| TREE-01 | Create tree (name, description, cover later); creator becomes Owner | MVP | 0 |
| TREE-02 | Switcher lists my trees with role + "New tree"; last used opens on sign-in | MVP | 0 |
| TREE-03 | Owner renames, edits description (cover photo in Phase 2 with media storage) | MVP | 0 |
| TREE-04 | Tree home person (Owner) and personal home person (each member) | MVP | 1 (needs people) |
| TREE-05 | Transfer ownership to an Editor (confirmed by typing the tree name) | MVP | 0 |
| TREE-06 | Delete tree: type name; hidden at once; restore within 30 days; purge after | MVP | 0 |
| TREE-07 | Leave a tree (not the Owner) | MVP | 0 |
| TREE-08 | Connect two trees at a shared person (both Owners agree) | P2 | 3 |
| TREE-09 | Plan limits (Free: 250 people, 2 GB) and usage shown | MVP | 0 (limits), 2 (storage) |

Note: SRS TREE-05 says "confirmation by OTP". Phase 0 uses typing the tree name (works for phone and email
users); revisit with two-step verification in Phase 3.

## API
| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| POST | /trees | signed in | create `{ name, description? }` |
| GET | /trees | signed in | my trees `[{ tree, role, peopleCount }]`; `?deleted=true` → my deleted, restorable trees |
| GET | /trees/current | tree.view | selected tree + my role + permissions + usage (uses `X-Tree-Id`) |
| PUT | /trees/current | tree.edit | `{ name?, description?, homePerson? }` |
| PUT | /trees/current/my-home-person | tree.view | `{ personId }` personal home person |
| DELETE | /trees/current | tree.delete | `{ confirmName }` → soft delete |
| POST | /trees/:id/restore | Owner of that deleted tree | restore within 30 days |
| POST | /trees/current/transfer | tree.delete (Owner) | `{ membershipId, confirmName }` |
| POST | /trees/current/leave | tree.view | leave (Owner refused) |
| GET | /trees/current/members | members.view | members list (full UI in 17) |
| PUT | /trees/current/members/:id | members.manage | `{ role }` |
| DELETE | /trees/current/members/:id | members.manage | remove member |

## Data
`trees`: `name`, `description`, `cover`, `homePerson`, `owner`, `plan` (free|premium), `visibility`
(family|link — Phase 2), `peopleCount` (maintained), `storageBytes`, `isDeleted`, `deletedAt`, timestamps.
`memberships` — see 00. `users.lastTreeId` remembers the last-used tree.

## Frontend
Top bar `TreeSwitcher` (base/Layout), `CreateTreeModel`, Settings › This tree tab
(`modules/UserModule/Settings/TreeSettings.tsx`), deleted-trees list with Restore.
Selected tree stored in the `SELECTED_TREE` cookie + `common.currentTree`.

## Business rules
1. Name 3–60 chars, unique among trees the user owns (case-insensitive); description ≤ 500.
2. Free limit reached → adding people blocked with an upgrade message; nothing is hidden or deleted.
3. Deleting: `confirmName` must equal the name exactly; all members lose access at once.
4. Restore only by the Owner within 30 days; daily job hard-deletes trees (and their data) after 30 days.
5. Transfer: target must be an active Editor; old Owner becomes Editor; exactly one Owner always.
6. Owner's account deleted → ownership passes to the longest-serving Editor; none → tree enters deletion.
7. Every change is written to the activity log.

## Test cases
**API:** create (201, Owner membership made); duplicate name → 409; name too short → 400; list shows role;
rename by Editor → 403; delete wrong name → 400; deleted tree → tree-scoped calls 403; restore by Owner
within 30 days; restore by non-owner → 403/404; restore after 30 days → 410/400; purge job removes data;
transfer to Editor works and roles swap; transfer to Viewer → 400; Owner leave → 400; Editor leave works;
role change by Editor → 403; 251st person on free plan → 409 (Phase 1 test).
**Component:** switcher lists trees and switches (cookie + reload of data); create modal validation;
delete modal requires exact name.
**Browser:** create a second tree, switch, data differs; delete and restore a tree.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 0 done — TREE-04 my home person set from the tree side panel (Phase 1); TREE-08 in Phase 3
