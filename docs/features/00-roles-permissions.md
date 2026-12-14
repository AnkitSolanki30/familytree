# 00 · Roles & permissions

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 | MVP | Members & roles (role table) | Roles & permissions (ROLE) |

## Summary
Every member of a tree has exactly one role in that tree. The API checks the role on every request;
the web app only hides what the role cannot use.

## Roles → permissions
Source of truth: `familytree-backend/src/fixtures/permissions.ts` (mirrored in
`familytree-frontend/src/constants/RolesPermission.ts`).

| Permission | Owner | Editor | Contributor | Viewer |
| --- | --- | --- | --- | --- |
| tree.view, people.view, media.view, members.view, activity.view | ✓ | ✓ | ✓ | ✓ |
| media.create | ✓ | ✓ | ✓ (own items) | – |
| people.create / edit / delete | ✓ | ✓ | – (suggestions in Phase 3) | – |
| media.editAny, members.invite, activity.undo, suggestions.review, hints.resolve, io.import, io.export | ✓ | ✓ | – | – |
| tree.edit, tree.delete, members.manage, privacy.manage, billing.manage | ✓ | – | – | – |

Editors may invite only Contributors and Viewers (checked in the service, MEM rules).

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| ROLE-01 | Exactly one Owner per tree; ownership transfer makes the old Owner an Editor | MVP | 0 |
| ROLE-02 | Owner cannot leave without transferring ownership or deleting the tree | MVP | 0 |
| ROLE-03 | Profile manager can edit that person's profile and privacy, even as Contributor | MVP | 3 |
| ROLE-04 | Custom role presets | P2 | 4 |

## How the guards work
1. `UserAuthGuard` — verifies the JWT, loads the user (must exist, not blocked, token issued after the last
   password change) → `req.headers.user_id`, `user_details`.
2. `TreeAccessGuard` — reads `X-Tree-Id`; loads the active membership `{ tree, user, isDeleted:false }` of a
   tree that is not deleted → `req.headers.tree`, `tree_role`, `permissions`, `member_person`.
   No active membership → 403 with `messages.common.tree_no_access`.
3. `HasAccessGuard('people.create')` — permission string must be in `req.headers.permissions`.

## Data
`memberships`: `tree`, `user`, `role` (OWNER|EDITOR|CONTRIBUTOR|VIEWER), `person` (linked person, optional),
`homePerson`, `joinedAt`, `lastActiveAt`, `isDeleted`. Unique index `{ tree, user }` for active rows.

## Business rules
1. Permission checks happen on the server for every route; UI hiding is convenience only.
2. A deleted tree denies every tree-scoped request except restore (Owner).
3. `lastActiveAt` updates at most once per hour per membership (cheap write).

## Test cases
**Unit:** permissionsForRole returns the table above for each role; HasAccessGuard allows/denies.
**API:** for one representative route per permission: Owner/Editor/Contributor/Viewer → allowed or 403;
missing `X-Tree-Id` → 400; tree you're not a member of → 403; deleted tree → 403; deleted membership → 403.
**Component:** buttons hidden when `permissions` lacks the string (e.g. "Add person" for Viewer).
**Browser:** covered by feature specs (Viewer sees no edit buttons).

## Status
- [x] Backend · [x] API tests · [x] Frontend (permission-based hiding) · [x] Component tests · [x] Browser tests · [x] Done (Phase 0)
