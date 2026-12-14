# Backend rules (short sheet)

Full rules: `../docs/ARCHITECTURE.md`. Feature specs: `../docs/features/`. Copy the nearest existing module;
new modules start from `npm run new:feature`.

- Controllers: `@UseGuards(UserAuthGuard, TreeAccessGuard)` at class level, `new HasAccessGuard(PERMISSIONS.X)`
  per route, `//desc //route //access` comment above every route, identity from `req.headers` only.
- Services: `{ data, meta?, msg }`; errors via `shared/utils/response.ts`; text via `shared/utils/messages.ts`.
- Every query filters `tree` + `isDeleted: false`. Soft delete. `pick()` whitelists for `$set`, filters and sort.
- Search: `searchRegex()` only. Ids: `isValidObjectId()` before queries.
- Pure logic in `<feature>.helpers.ts` + `.spec.ts`. API tests in `test/<feature>.e2e-spec.ts` covering
  200/201, 400, 401, 403 (wrong role) and 404 (other tree).
- Log every change with ActivityLogService (from Phase 0).
- Never commit `.env`. Never point a local `.env` at a production database.
- Done = `npm run test:all` green.
