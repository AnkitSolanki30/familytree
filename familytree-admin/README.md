# familytree-admin

The admin console: a separate React app for FamilyTree staff (super admins and support). Same stack and
folder layout as `familytree-frontend`, its own sign-in, its own address.

| | |
| --- | --- |
| Run | `npm run dev` from the repository root (all three apps), or `npm run dev` here → http://localhost:5176 |
| API | `/api/admin/*` on the same NestJS API (Vite forwards `/api` to http://localhost:4000) |
| Sign in | an account with `userType: ADMIN` and an `adminRole`; the first one comes from `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` in the API's `.env` |
| Session | JWT in the `ADMIN_ACCESS_TOKEN` cookie (its own name, because on localhost all ports share cookies) |
| Tests | `npm test` (Vitest + Testing Library), `npm run lint`, `npm run build` |
| Deploy | Render static site `familytree-admin` (see `render.yaml` and `DEPLOY.md`) |

## Screens

| Route | Screen | Who |
| --- | --- | --- |
| `/login` | Admin sign in | everyone (only admins get through) |
| `/change-password` | Choose your password (new admins with a temporary password) | the admin who must change it |
| `/dashboard` | Figures, sign-ups per day, things needing attention | all admins |
| `/access-requests` | Pending / approved / rejected requests; approve shows the temporary password once | all admins; approve and reject: super admins |
| `/users` | Search, filters, details; sign out everywhere, new temporary password, block/unblock | all admins; block/unblock: super admins |
| `/trees` | Trees with owner and counts; members by name and role | all admins |
| `/admins` | Add admin, change role, remove | super admins |
| `/audit-log` | Every admin action, filtered by action, admin and dates | all admins |

## Copied from familytree-frontend

These files started as copies. A fix in one app may be needed in the other too, so keep them in step.

| File here | Copied from `familytree-frontend/` | Changed? |
| --- | --- | --- |
| `src/base/StandardInput/StandardInput.tsx` | same path | no |
| `src/base/StandardButton/StandardButton.tsx` | same path | no |
| `src/base/StandardCheckbox/StandardCheckbox.tsx` | same path | no |
| `src/base/Notifications/Notifications.tsx` | same path | no |
| `src/base/Loader/CustomLoader.tsx` | same path | no |
| `src/utils/cookieUtils.ts` | same path | no |
| `src/utils/interface.tsx` | same path | no |
| `src/utils/validationsUtils.tsx` | same path | no |
| `src/utils/patterns.ts` | same path | only `EMAIL_PATTERN` kept |
| `src/utils/helpers.tsx` | same path | only `ConditionalRender`, `debounceCall`; adds `formatWhen` |
| `src/utils/apiCalls.tsx` | same path | admin cookie; no tree header |
| `src/utils/session.ts` | same path | admin cookie; sign-out removes only that cookie |
| `src/styles/theme_includes/_0_theme_settings.scss` | same path | no |
| `src/styles/theme.scss` | same path | only the base rules |
| `src/redux/store.ts`, `src/redux/HooksRedux.ts` | same path | no |
| `test/setup.ts`, `test/renderWithProviders.tsx` | same path | admin fixtures |
| `tsconfig.json`, `vite.config.ts`, `public/images/logo.svg` | same path | port 5176 |

New here: `src/base/Layout/AdminLayout.tsx`, `src/base/ConfirmModel/ConfirmModel.tsx`, `src/base/TempPasswordBanner/*`,
`src/base/Pager/*`, `src/base/StatusPill/*`, `src/styles/_admin_page.scss`, `src/constants/Labels.ts`,
`src/modules/AuthModule/*`, `src/modules/AdminModule/*`, `src/redux/Admin/*`.

## Rules

Same as `familytree-frontend/CLAUDE.md`: components never call axios directly (thunks in `src/redux/Admin/*`),
every route path lives in `src/constants/RouteUrls.ts`, validations in `src/utils/validations/`, accessible markup
(real buttons and labels), and a test next to every screen. Never show or log a temporary password anywhere except
the one-time banner after approval.
