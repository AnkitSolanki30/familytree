# Testing

Every feature is tested at three layers. A feature is **done** only when all three are green.

| Layer | Tool | Where | Runs against |
| --- | --- | --- | --- |
| Backend unit | Jest | `familytree-backend/src/**/<name>.spec.ts` (beside the code) | pure functions, guards |
| Backend API | Jest + Supertest | `familytree-backend/test/<feature>.e2e-spec.ts` | real app + in-memory MongoDB |
| Frontend component | Vitest + React Testing Library | `familytree-frontend/src/**/<Name>.test.tsx` | jsdom, API mocked on the axios instance |
| Browser (end-to-end) | Playwright | `e2e/<feature>.spec.ts` | real API + web app + `familytree_e2e` database |

## Commands

| Command | What it runs |
| --- | --- |
| `npm test` | backend unit + API, frontend component |
| `npm run test:be` / `npm run test:fe` | one side only |
| `npm run test:e2e` | Playwright (starts both apps; MongoDB must be running) |
| `npm run test:everything` | all of the above |
| `npm --prefix familytree-backend run test:cov` | backend unit coverage |
| `npm --prefix familytree-frontend run test:cov` | frontend coverage |

## What each feature must test

**Backend API tests** — for every endpoint:
1. Success path (status 200/201 and response shape `{ msg, data, meta? }`).
2. Validation: each required field missing, each limit exceeded → 400 with a clear `message`.
3. No token → 401. Expired/invalid token → 401.
4. Wrong role → 403 (test each role from the permission table that must be refused).
5. Another tree's record → 404 (never leak that it exists).
6. Every business rule and edge case listed in the feature doc.
7. Activity is recorded for every change.

**Backend unit tests** — every function in `<feature>.helpers.ts`, including edge cases.

**Frontend component tests** — for every screen:
1. Renders with data; shows the empty state; shows the loader.
2. Form validation messages appear only after submit and block the API call.
3. Success path calls the right thunk and shows the success message.
4. Failure path resets loading.
5. Buttons the user's role may not use are hidden.

**Browser tests** — every acceptance criterion in the feature doc, written as a user would do it.

## Conventions

- Tests never use the development database. API tests use `mongodb-memory-server`; browser tests use
  `familytree_e2e`.
- `EXPOSE_DEV_CODES=true` (tests only) makes the API return OTPs and email tokens so tests can sign in.
  The server refuses to start with it in production.
- Each test file creates its own data (helpers in `familytree-backend/test/` and `e2e/helpers/`); no test
  depends on another test's data.
- Name tests after behaviour: `it("blocks a link that makes someone their own ancestor")`.
- Bugs get a failing test first, then the fix.

## Definition of done (per feature)

- [ ] Every requirement in the feature doc's phase scope implemented
- [ ] Backend unit + API tests cover the checklist above
- [ ] Component tests for every screen
- [ ] Playwright test per acceptance criterion
- [ ] `npm run lint`, `npm test`, `npm run test:e2e` all green
- [ ] Feature doc "Status" section updated
