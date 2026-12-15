# Architecture and coding rules

FamilyTree follows the SME Hub / Venturewize project guide (`PROJECT_STRUCTURE_AND_RULES.md`): **consistency over
cleverness** — a new feature should look like a copy of an existing one. This file is that guide adapted to
FamilyTree. Where they differ, this file wins; differences are listed in section 10.

## 1. System overview

```
Browser ──► React SPA (Vite)              familytree-frontend/   (family website)
        └─► React SPA (Vite)              familytree-admin/      (admin console, separate site)
              │  one axios instance per app; raw JWT in "Authorization"; selected tree in "X-Tree-Id"
              ▼
          NestJS API (prefix /api)        familytree-backend/
              │  UserAuthGuard → TreeAccessGuard → HasAccessGuard('module.action') → Controller → Service
              ▼
          MongoDB (Mongoose models)  + SendGrid (email), SMS provider (TBD), file storage (Phase 2), Sentry
```

- **Tenancy is per tree.** One web address for everyone. Every tree-scoped request sends `X-Tree-Id`.
  `TreeAccessGuard` checks the user's **membership** in that tree and puts `tree`, `tree_role`, `permissions`
  and `member_person` on `req.headers`. Services always filter by `tree`.
- **Roles are per tree:** `OWNER`, `EDITOR`, `CONTRIBUTOR`, `VIEWER` (see `docs/features/00-roles-permissions.md`).
  Permission strings (`people.create`) live in `familytree-backend/src/fixtures/permissions.ts` and the same
  strings in `familytree-frontend/src/constants/RolesPermission.ts`.
- **Platform admins** (our staff) are `userType: ADMIN` with an `adminRole` (`super_admin`, `support`). They use
  the separate admin console (`familytree-admin/`, routes under `/api/admin/*`, `AdminGuard`); see
  `docs/features/24-admin-panel.md`.

## 2. Tech stack

| Concern | Frontend | Backend |
| --- | --- | --- |
| Language | TypeScript 5 (`strict`, `noImplicitAny: false`) | TypeScript 5 (`strictNullChecks: false`, `noImplicitAny: false`) |
| Framework | React 19, Vite 8 | NestJS 12 (Express) |
| State / data | Redux (`legacy_createStore` + `combineReducers`), `createSlice`, `redux-thunk` | Mongoose 8 models |
| HTTP | One `axios` instance (`utils/apiCalls.tsx`) | Controllers + guards |
| Validation | `validationFunctions` + `ValidationSet` per screen | `class-validator` DTOs + global `ValidationPipe` (whitelist) |
| UI | `react-bootstrap` + Bootstrap 5 SCSS themed with design tokens | – |
| Auth | JWT in `ACCESS_TOKEN` cookie | `@nestjs/jwt`, `UserAuthGuard` |
| Email | – | SendGrid + Handlebars (`emailTemplates/*.hbs`); `console` provider in development |
| Scheduling | – | `@nestjs/schedule` (`@Cron`) |
| Errors | Sentry, `react-toastify` | Sentry (`instrument.ts`), `AllExceptionsFilter` |
| Dates | `moment` | `moment` |
| Tests | Vitest + React Testing Library | Jest unit (`*.spec.ts`) + API tests (`test/*.e2e-spec.ts`, Supertest, in-memory MongoDB) |
| Browser tests | Playwright (`e2e/`) | – |

## 3. Frontend folder structure

```
familytree-frontend/src/
├── main.tsx  App.tsx  routes.tsx
├── base/                    # ALL reusable building blocks (Standard*, Models/, Loader/, Notifications/, Layout/)
├── constants/               # RouteUrls.ts, RolesPermission.ts, Strings.ts (env)
├── modules/
│   ├── AuthModule/          # Login, Signup (request login), ChangePassword, ForgotPassword, ResetPassword, VerifyEmail
│   ├── Routes/UserRoutes/   # signed-in route list
│   └── UserModule/<Feature>/  # <Feature>Board.tsx, <Feature>Form.tsx, <Feature>.scss, *.test.tsx
├── redux/
│   ├── store.ts rootReducer.ts HooksRedux.ts
│   ├── CommonAPI/           # userProfile, currentTree, permissions, searchText
│   └── UserModule/<Feature>/  # <Feature>Urls.ts, Interface.ts, Slice.ts, Actions.ts
├── styles/                  # theme.scss + theme_includes/_0_theme_settings.scss (tokens)
└── utils/                   # apiCalls.tsx, helpers.tsx, interface.tsx, validationsUtils.tsx, patterns.ts,
                             # cookieUtils.ts, enums/misc.ts, validations/<Feature>Validations.ts
```

**Mirror rule:** a feature has the same name in `modules/UserModule/<Feature>/`, `redux/UserModule/<Feature>/`,
`utils/validations/<Feature>Validations.ts`, its route/permission constants, its backend module and its
`docs/features/` doc.

## 4. Frontend rules

- Function components only. Page wrapper `<div id="snake_case_screen">` scopes the SCSS.
- Reuse `base/` first. A missing primitive becomes `base/Standard<Name>/` with props
  `label, placeholder, value, onChange(value, name?), className, disabled, showError, validations`.
- `<ConditionalRender condition={…}>` instead of multi-line `&&`.
- Modals: `base/Models/<Name>Model/` (spelled "Model"), always conditionally rendered.
- Never call axios in a component: dispatch a thunk. Thunk shape:
  `(args) => async (dispatch) => { try { const response = await instance.get(...); return response; } catch (err) { throw err; } }`.
- Component calls: `setIsLoading(true)` → `try` → success reads `response?.data?.msg` → `catch` logs
  `console.error("catch error", error)` → `finally` `setIsLoading(false)`. Don't toast server errors (the
  interceptor does).
- Forms: one `useState` per field, `showError` flag, rules in `utils/validations`, `checkFormValidity` before submit.
- Lists: server-side paging; store `meta` only when `meta.currentPage === 1`; search debounced 500 ms.
- Paths from `RouteUrls.ts`, permissions from `RolesPermission.ts` — never hard-coded. Hide UI with
  `permissions.includes(X)`; the backend still enforces.
- Styling: Bootstrap utilities + tokens from `_0_theme_settings.scss`. No Tailwind, no CSS-in-JS.
  Icons are `<img src="/images/x.svg" alt="" />`.
- Accessibility: real `<button>`/`<a>`, labels on every input, `aria-label` on icon-only buttons.
- Double quotes, semicolons. Dates shown with `moment(x).format("DD MMM YYYY")`.

## 5. Backend folder structure

```
familytree-backend/src/
├── instrument.ts main.ts app.ts app.module.ts health.controller.ts
├── config/config.ts                 # all env reads
├── boot/                            # run in order, awaited, before listen (00_checkEnv, 01_initDb, 02_syncIndexes, 03_seedSuperAdmin)
├── fixtures/permissions.ts          # tree roles → permission strings
├── shared/
│   ├── shared.module.ts             # JwtModule + guards (global)
│   ├── guards/                      # auth.guard.ts (+ first-login lock), passwordChange.decorator.ts, treeAccess.guard.ts, hasAccess.guard.ts
│   ├── filters/allExceptions.filter.ts
│   └── utils/                       # response.ts, messages.ts, common.ts (+ .spec.ts)
├── modules/<feature>/               # <feature>.module|controller|service.ts, dto/, model/, <feature>.helpers.ts (+ .spec.ts)
└── emailTemplates/*.hbs
familytree-backend/test/             # API tests: <feature>.e2e-spec.ts + testApp.ts (in-memory MongoDB)
```

## 6. Backend rules

- **Controller:** class-level `@UseGuards(UserAuthGuard, TreeAccessGuard)` (only `UserAuthGuard` for
  non-tree routes); route-level `@UseGuards(new HasAccessGuard(PERMISSIONS.X))`. Comment block above each route:
  `//desc`, `//route METHOD /path`, `//access Public|Private`. Identity from `req.headers`
  (`tree`, `user_id`), never from the body. Controllers stay thin.
- **Service:** all logic and DB access; returns `{ data, meta?, msg }`; throws through `shared/utils/response.ts`
  (`sendBadRequest` 400, `sendUnauthorized` 401, `sendForbidden` 403, `sendNotFound` 404, `sendError` 406,
  `sendConflict` 409, `sendTooManyRequests` 429). All text in `shared/utils/messages.ts`.
- **Scope every query** by `tree` and `isDeleted: false`. Soft delete (`isDeleted`, `deletedAt`); keep
  `createdBy`/`updatedBy`.
- **Never** `$set: body` — whitelist with `pick(body, EDITABLE_FIELDS)`. Whitelist filter and sort keys.
  Build search RegExps only with `searchRegex()` (escaped). Validate ids with `isValidObjectId`.
- **List pattern:** `readPageQuery()` → `find(filter).sort().skip().limit()` → `meta` only on page 1 via `buildMeta()`.
- **Activity log:** every create/update/delete calls `ActivityLogService` (Phase 0) with field-level changes.
- Pure rules go in `<feature>.helpers.ts` with a Jest `.spec.ts` beside it.
- Await or `.catch()` every email/SMS send. Scheduled jobs: `@Cron` in a service, wrapped in try/catch.
- Models: Mongoose schema + `I<Name>` interface + default-exported model; collection names lowercase plural.

## 7. Frontend ↔ backend contract

| Topic | Rule |
| --- | --- |
| Base URL | `/api` (dev: Vite proxy to `localhost:4000`; prod: same origin or `VITE_REACT_APP_BASE_URL`) |
| Auth header | `Authorization: <raw JWT>` from the `ACCESS_TOKEN` cookie (backend also accepts `Bearer …`) |
| Tree header | `X-Tree-Id: <tree id>` from the `SELECTED_TREE` cookie on every tree-scoped call |
| Extra header | `X-User-Consent: true` |
| Success body | `{ msg, data, meta? }` |
| Status codes | POST create → 201; GET/PUT/DELETE → 200 |
| Error body | `{ error, message }`; the axios interceptor toasts `message` (pass `{ silent: true }` to suppress) |
| 401 | Frontend clears cookies and goes to `/auth/login` |
| Pagination | `?page=&limit=&search=&sortBy=`; `meta` only on page 1: `{ currentPage, recordsPerPage, totalRecords, totalPages }` |
| Ids | Mongo `_id` strings |
| Partial dates | `{ year, month?, day?, accuracy: exact|about|before|after|between, toYear?, toMonth?, toDay? }` — never invent missing parts |
| Permissions | Same `module.action` strings both sides; backend enforces, frontend only hides |

## 8. Naming

| Item | Frontend | Backend |
| --- | --- | --- |
| Feature folder | `PascalCase` (`People`) | `camelCase` (`people`, `lifeEvents`) |
| Files | `PeopleBoard.tsx`, `PeopleActions.ts` | `people.controller.ts`, `dto/createPeopleDto.ts`, `model/person.model.ts` |
| Interfaces | `IPerson` | `IPerson` |
| Modals | `DeleteModel.tsx` | – |
| Constants | `SCREAMING_SNAKE_CASE` | `SCREAMING_SNAKE_CASE` |
| Permissions | `PEOPLE_CREATE = "people.create"` | `PERMISSIONS.PEOPLE_CREATE` |
| Routes | `PEOPLE_BOARD = APP + "/people"` | `@Controller('people')` → `/api/people` |
| Messages | – | `messages.people.created` |

## 9. Adding a feature end to end

1. Read/complete its doc in `docs/features/`.
2. `npm run new:feature -- <Name> --route <route> --perm <PREFIX>` and follow the printed steps.
3. Backend: model → DTOs → helpers (+ spec) → service → controller → register module → messages → API tests.
4. Frontend: Urls/Interface/Slice/Actions → validations → screens → route + sidebar → component tests.
5. Browser test for each acceptance criterion in `e2e/<feature>.spec.ts`.
6. `npm run test:everything` green, then tick the doc's checklist.

## 10. Differences from the SME Hub guide

| Guide | FamilyTree | Why |
| --- | --- | --- |
| Tenant per subdomain (`req.customDomain`, `company`) | Tenant per tree (`X-Tree-Id`, `req.headers.tree`) | Agreed: one address, users belong to many trees |
| `systemRole` + DB-synced role fixtures | Fixed tree roles in `fixtures/permissions.ts` | Four fixed roles; no DB sync needed |
| NestJS 9, Mongoose 7, Vite 4 | NestJS 12, Mongoose 8, Vite 8, TS 6 (backend) / TS 7 (web), Node 24 | Supported versions with security fixes |
| Env var `url` | `MONGO_URL` | Clearer name |
| No frontend tests | Vitest + RTL + Playwright | Agreed: production-ready testing |
| Boot scripts sync modules/roles, seed admin | Boot: check env, connect DB, sync indexes | Admin seed comes with the admin panel (Phase 2) |
