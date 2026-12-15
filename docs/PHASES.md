# Build phases

Features are built in five phases. A phase is finished only when every feature in it meets the
**definition of done** in [TESTING.md](TESTING.md). Feature details are in [features/](features/).
Requirement IDs (e.g. `PER-07`) refer to the [SRS](https://claude.ai/artifact/XcjqoCp8vgigEAP4kQRTHH).

| Phase | Goal | Release |
| --- | --- | --- |
| **Setup** ✅ | Repo, both apps, one run command, shared layer, test tooling, docs, templates | – |
| **0 – Foundation** ✅ | Sign in, accounts, trees, roles, permission guards, activity recording, app shell | internal |
| **1 – Core family tree** | Onboarding, people & relationships, tree view, profile, people list, home | internal alpha |
| **2 – Collaboration & memories** | Invites, photos & stories, events & reminders, notifications, privacy, settings, GEDCOM, admin | **MVP launch** |
| **3 – Insight & polish (P2)** | Relationship finder & kinship terms, timeline, map, hints & merge, charts, billing, P2 items | v1.1 |
| **4 – Advanced (P3)** | AI assistant, other-tree matches, posters & family book, video, more languages | v1.2+ |

## Setup (done)

- Monorepo: `familytree-backend/` (NestJS + Mongoose), `familytree-frontend/` (React + Vite), `e2e/` (Playwright).
- `npm run dev` runs both; `npm test`, `npm run test:e2e`, `npm run build`.
- Shared backend layer: config, boot scripts, error format, guards (auth, tree access, permission), utils.
- Shared frontend layer: axios instance, Redux store, validation helpers, base inputs, theme tokens.
- Feature templates + `npm run new:feature` generator. All feature docs.

## Phase 0 – Foundation (done)

Result: 85 backend tests (33 unit, 52 API), 36 frontend component tests, 11 browser tests — all passing.


| Order | Feature doc | Scope in this phase |
| --- | --- | --- |
| 1 | [00 Roles & permissions](features/00-roles-permissions.md) | Role fixtures, TreeAccessGuard membership lookup, HasAccessGuard on every route |
| 2 | [18 Activity & approvals](features/18-activity-approvals.md) | ACT-01 recording service (used by every later feature) |
| 3 | [01 Authentication](features/01-authentication.md) | AUTH-01..06, 10 (delete account API), 11; Google sign-in when `GOOGLE_CLIENT_ID` is set |
| 4 | [03 Trees](features/03-trees.md) | TREE-01..07, 09 (members list/role change/remove APIs needed for transfer) |
| 5 | [21 Settings](features/21-settings.md) | SET-01 My account, SET-02 This tree, SET-06 time zone |
| 6 | App shell | Top bar (tree switcher, search box, account menu), side menu, protected routes, 401 handling, cross-tab logout |

**Exit criteria:** a user can sign up (phone OTP or email), sign in/out, create/rename/switch/delete/restore
trees; every API route is protected and tested for 401/403/404; activity is recorded.

## Phase 1 – Core family tree ✅ Done

| Order | Feature doc | Scope |
| --- | --- | --- |
| 1 | [04 People & relationships](features/04-people-relationships.md) | PER-01..11, 13 (+ PER-15 completeness) |
| 2 | [05 Tree view](features/05-tree-view.md) | VIEW-01..03, 06..10, 13..15 |
| 3 | [06 Person profile](features/06-person-profile.md) | PROF-01..07, 09, 10 (no print), 13 |
| 4 | [07 People list & search](features/07-people-list-search.md) | LIST-01..04, 06, 07 (people), 08 (exact + prefix) |
| 5 | [08 Relationship finder](features/08-relationship-finder.md) | REL-08 "relation to you" label only |
| 6 | [02 Onboarding](features/02-onboarding.md) | ONB-01..03, 05..09 (step 4 invites waits for Phase 2) |
| 7 | [09 Home dashboard](features/09-home-dashboard.md) | HOME-01..06, 09 (upcoming dates computed from people) |

**Exit criteria:** a new user completes onboarding, builds a 4-generation tree with all relationship types,
views it in Family/Pedigree/Descendants, edits and deletes/restores people, finds anyone by search; all rules
(no loops, max two biological parents, date checks) enforced and tested.

**Result (Phase 1):** backend 116 unit + 117 API tests, frontend 130 component tests, 27 browser tests (Phase 0 + 1)
all passing; both production builds pass. New modules: `people` (people, parent–child links, partnerships, life
events), `treeGraph` (graph + relationship labels + `/tree-view`), `dashboard`. Frontend: onboarding wizard, Family
tree (pan/zoom, 3 views, side panel, "not linked" tray), People list + bin, add/edit form, profile, Home dashboard,
Ctrl+K search, family friends (PER-16), sibling order (PER-17), linking a parent links their spouse too, "I don't remember the name" (PER-18), editable setup wizard (Back updates saved people). Not in Phase 1 by design: Step/Foster/Guardian links, duplicate warning, profile photo, print.

### Phase 1 follow-up – Request login and admin console ✅ Done

| Feature | Done |
| --- | --- |
| [01 Authentication](features/01-authentication.md) | AUTH-12..14: request login, temporary password + forced change, mobile code for existing accounts only; `modules/auth` split out of `modules/user`; website `modules/AuthModule` |
| [24 Admin panel](features/24-admin-panel.md) | Part A: separate `familytree-admin` app, admin sign-in, access requests (approve/reject), Super admin + Support roles, audit log, super admin from settings |

**Part B ✅:** admin dashboard, users (sign out everywhere, temporary password, block), trees, admins and audit log.

**Forgot password + sign-in limit ✅:** forgot password goes to a super admin (Access requests → Password resets);
temporary passwords are super-admin only; 5 attempts per device in 10 minutes, then a 10-minute wait (AUTH-04, AUTH-15).

**Result:** backend 122 unit + 173 API tests, website 140 component tests, admin 41 component tests, 28 browser
tests, all passing; all three production builds pass.

## Phase 2 – Collaboration & memories (MVP launch)

| Order | Feature doc | Scope |
| --- | --- | --- |
| 1 | [17 Members & invites](features/17-members-invites.md) | MEM-01..07, 09; onboarding step 4 |
| 2 | [18 Activity & approvals](features/18-activity-approvals.md) | ACT-02, 03, 07 (history UI + undo) |
| 3 | [20 Privacy](features/20-privacy.md) | PRIV-01 (Family, Link), 02..05, 07, 08, 10, 11 |
| 4 | [11 Photos & stories](features/11-media-stories.md) | MEDIA-01..06, 08, 13 (file storage decided first) |
| 5 | [12 Events & reminders](features/12-events-reminders.md) | EVT-01..03, 08 (app + email) |
| 6 | [19 Notifications](features/19-notifications.md) | NOTIF-01, 02, 04, 06 |
| 7 | [21 Settings](features/21-settings.md) | SET-03 (English + Hindi), 04, 07 |
| 8 | [16 Import / export](features/16-import-export.md) | IO-01, 02 (new tree), 05, 07, 10, 12 |
| 9 | [24 Admin panel](features/24-admin-panel.md) | ADM-01..03, 08 |

**Exit criteria:** all MVP requirements in the SRS pass their acceptance tests; security review done;
backups and monitoring live; legal review of privacy policy complete.

## Phase 3 – Insight & polish (P2)

[08 Relationship finder](features/08-relationship-finder.md) (full), [10 Timeline](features/10-timeline.md),
[13 Places map](features/13-places-map.md), [14 Hints & merge](features/14-hints-merge.md),
[15 Charts & reports](features/15-charts-reports.md), [22 Plans & billing](features/22-plans-billing.md),
and every P2 item listed in the other feature docs (suggestions & approvals, WhatsApp, Hindu calendar,
audio stories, albums, comments, Excel import/export, fan chart, profile managers, two-step verification).

## Phase 4 – Advanced (P3)

[23 AI assistant](features/23-ai-assistant.md) and every P3 item in the other docs (other-tree matches,
posters, family book, print ordering, migration animation, video, photo enhance, more languages,
Google Drive backup, community features).

## Open decisions (needed before the phase that uses them)

| Decision | Needed by |
| --- | --- |
| SMS / WhatsApp provider for OTP | Phase 0 go-live (development uses the console) |
| File storage (S3 / DigitalOcean Spaces / other) for photos | Phase 2 |
| Hindu calendar (tithi) source | Phase 3 |
| Payment gateway and Premium price | Phase 3 |
| Hosting and domain | Phase 2 launch |
