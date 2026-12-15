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
| GET | /admin/dashboard | Admin | users, newUsers (7 d), activeUsers (30 d), trees, treesInBin, people, `signupsPerDay` (14 India-time days), `attention` |
| GET | /admin/users?filter=&search=&page= | Admin | `filter`: all, mustChangePassword, blocked; rows with `treesCount`, no secrets |
| GET | /admin/users/:id | Admin | account facts, who approved it, trees with roles (no tree contents) |
| POST | /admin/users/:id/sign-out | Admin | sets `sessionsValidAfter`: every older token is refused |
| POST | /admin/users/:id/temp-password | Admin | new temporary password (shown once, 7 days, must change); ends sessions; needs an email |
| POST | /admin/users/:id/block · /unblock | Super admin | blocked: refused at once with 403 `error: "Account Blocked"`; trees stay for other members |
| GET | /admin/trees?search=&page= | Admin | name, owner, peopleCount, membersCount, status, days left to restore |
| GET | /admin/trees/:id/members | Admin | member names and roles only |
| GET | /admin/admins | Super admin | admin accounts |
| POST | /admin/admins | Super admin | `{ email, name?, role }`: existing account promoted (keeps password) or new account with a temporary password |
| PUT | /admin/admins/:id/role | Super admin | `{ role }` |
| DELETE | /admin/admins/:id | Super admin | removes admin rights; the account stays as a family account |
| GET | /admin/audit?action=&actor=&from=&to=&page= | Admin | newest first; `meta.actors` for the filter; dates are India-time days |

## Data
- `users.sessionsValidAfter`: set by "Sign out everywhere" (rounded down to the second); the auth guard refuses older tokens.
- `adminAuditLogs`: `actor`, `actorEmail`, `action` (admin.signed_in, access_request.approved/rejected,
  user.signed_out_everywhere, user.temp_password_issued, user.blocked, user.unblocked, admin.added,
  admin.role_changed, admin.removed),
  `targetType`, `targetId`, `details` (never passwords), `ip`, `createdAt`. A failed audit write undoes the action.

## Business rules
1. A request is handled once: approve/reject claim it atomically; a second attempt → 409.
2. If the email or mobile got an account meanwhile, approval fails (409) and the request is closed as rejected.
3. Support admins can view everything, sign people out everywhere and issue temporary passwords. Only super
   admins approve/reject requests, block/unblock and manage admins.
4. User actions never apply to your own account, and admin accounts are managed on the Admins page.
5. A temporary password needs an account email (phone- or Google-only accounts cannot sign in with a password).
6. Admins: you cannot change your own role or remove yourself; there is always at least one active super admin.
7. Blocking does not hide the person's trees from the other members.

## Test cases
**API:** every admin route refuses normal users (403) and anonymous calls (401); support cannot approve/reject;
super admin seed (create, promote, weak password); admin login (role returned, audited, non-admin generic 401,
blocked 403); list/search/summary/paging; approve (password format, hash, 7-day expiry, audit without the
password, never shown again); handled once (incl. two at the same moment); email taken meanwhile; reject reason.
**API (Part B):** access per role for every route; dashboard counts and India-time days; users list/filters/search,
details without secrets, sign out everywhere, temporary password (ends sessions, never in the audit), no-email
refusal, block/unblock (Account Blocked code) and never on yourself or admins; trees list/search/members;
admins add (existing / new with temporary password and forced change), role change, remove, last super admin;
audit filters and dates.
**Component (admin app):** login validation and success; list, approve with one-time password + copy, reject
with reason, support sees no buttons, tabs + search, empty state; route guards.
**Browser:** approve a request in the admin console as part of the sign-up flow; family member refused; block →
signed out and refused → unblock → signs in, both in the audit log; temporary password for a forgotten password.

## Status
- [x] Design · [x] Backend · [x] Tests · [x] Frontend · [x] Done for Phase 1 scope
- Part A: separate admin app, admin sign-in, access requests, roles, audit log.
- Part B: dashboard (ADM-01, no revenue/storage yet), users (ADM-02), trees (ADM-03, no plan or ownership
  transfer yet), admins page (ADM-08), audit log page. New admins choose their password in the admin app.
- Later: support access (ADM-05), removal queue (ADM-04), reference lists (ADM-06), plans (ADM-07), two-step
  verification for admins.
