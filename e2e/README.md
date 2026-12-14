# End-to-end tests (Playwright)

- One spec file per feature: `e2e/<feature>.spec.ts`, named after the feature doc in `docs/features/`.
- Each acceptance criterion in the feature doc becomes at least one `test(...)`.
- Tests run against a separate database (`familytree_e2e`), never your development data.
- Helpers shared between specs go in `e2e/helpers/`.

Run: `npm run test:e2e` (first time: `npx playwright install chromium`).
