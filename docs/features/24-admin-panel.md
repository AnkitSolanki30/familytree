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
| ADM-08 | Admin roles (Super admin, Support, Finance); all admin actions audited | MVP | 2 (Super admin + Support done in 1) |
| ADM-09 | Access requests: list by status, search, approve (account + temporary password shown once), reject with reason | MVP | 1 |

## Design
A **separate app**, `familytree-admin/` (React + Vite, port 5176 locally, its own Render static site), with its own
sign-in. Design: [sign-in screens canvas](https://claude.ai/artifact/SpqiethyoPJPMtiHtFkrGG) (screens 5–6).
Shared building blocks are copied from `familytree-frontend` (listed in `familytree-admin/README.md`).
Backend: `modules/admin` with `AdminGuard` (`userType: ADMIN` + `adminRole`) and `@AdminRoles(...)`.
The first super admin comes from `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` (boot step `03_seedSuperAdmin`):
created if no account has that email, an existing account is promoted and keeps its password; a weak password
stops the start-up. Two-step verification for admins is still to do (needs an authenticator app or SMS).

## API (all under `/api`)
| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | /admin/auth/login | Public | `{ email, password, keepSignedIn? }` → `{ token, user }` with `adminRole`; non-admins get the wrong-password message |
| GET | /admin/auth/me | Admin | the signed-in admin |
| GET | /admin/access-requests?status=&search=&page=&limit= | Admin | list (default pending) + `meta.summary` counts per status |
| POST | /admin/access-requests/:id/approve | Super admin | creates the account → `{ user, tempPassword, tempPasswordExpiresAt }` (password only here, once) |
| POST | /admin/access-requests/:id/reject | Super admin | `{ reason? }` (≤ 300 chars) |

## Data
- `adminAuditLogs`: `actor`, `actorEmail`, `action` (admin.signed_in, access_request.approved/rejected),
  `targetType`, `targetId`, `details` (never passwords), `ip`, `createdAt`. A failed audit write undoes the action.

## Business rules
1. A request is handled once: approve/reject claim it atomically; a second attempt → 409.
2. If the email or mobile got an account meanwhile, approval fails (409) and the request is closed as rejected.
3. Support admins can view requests but not approve or reject them.

## Test cases
**API:** every admin route refuses normal users (403) and anonymous calls (401); support cannot approve/reject;
super admin seed (create, promote, weak password); admin login (role returned, audited, non-admin generic 401,
blocked 403); list/search/summary/paging; approve (password format, hash, 7-day expiry, audit without the
password, never shown again); handled once (incl. two at the same moment); email taken meanwhile; reject reason.
**Component (admin app):** login validation and success; list, approve with one-time password + copy, reject
with reason, support sees no buttons, tabs + search, empty state; route guards.
**Browser:** approve a request in the admin console as part of the sign-up flow; family member refused.

## Status
- [x] Design (sign-in + access requests) · [x] Backend (Part A) · [x] Tests · [x] Frontend (Part A) · [ ] Done
- Part A done: separate admin app, admin sign-in, access requests, roles, audit log.
- Part B to do: dashboard (ADM-01), users (ADM-02), trees (ADM-03), admins page, audit log page.
