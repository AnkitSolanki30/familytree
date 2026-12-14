# Frontend rules (short sheet)

Full rules: `../docs/ARCHITECTURE.md`. Feature specs: `../docs/features/`. Copy the nearest existing feature;
new features start from `npm run new:feature`.

- Function components; page root `<div id="snake_case_screen">`; reuse `base/` first.
- No axios in components — dispatch thunks from `redux/UserModule/<Feature>/<Feature>Actions.ts`.
- `try / catch (console.error("catch error", error)) / finally setIsLoading(false)`; success toast from
  `response?.data?.msg`; never re-toast server errors.
- Forms: one `useState` per field, rules in `utils/validations/<Feature>Validations.ts`, `checkFormValidity`.
- `Standard*` inputs pass the value to `onChange`, not the event.
- Paths from `constants/RouteUrls.ts`, permissions from `constants/RolesPermission.ts`.
- Styling: Bootstrap + tokens in `styles/theme_includes/_0_theme_settings.scss`; no inline colours.
- Every screen: a `*.test.tsx` beside it (render, validation, success, failure, permission-hidden UI).
- Done = `npm run lint && npm test` green, and the feature's Playwright spec passes.
