# Templates

Structural files every feature copies, so all code looks the same. Don't copy them by hand — run:

```bash
npm run new:feature -- <PascalName> --route <url-segment> --perm <PERMISSION_PREFIX>
```

| Template | Becomes |
| --- | --- |
| `backend-feature/__feature__.module.ts` etc. | `familytree-backend/src/modules/<camelName>/…` |
| `backend-feature/__feature__.e2e-spec.ts` | `familytree-backend/test/<camelName>.e2e-spec.ts` |
| `frontend-feature/module/*` | `familytree-frontend/src/modules/UserModule/<Name>/…` |
| `frontend-feature/redux/*` | `familytree-frontend/src/redux/UserModule/<Name>/…` |
| `frontend-feature/validations/*` | `familytree-frontend/src/utils/validations/<Name>Validations.ts` |
| `e2e-feature.spec.ts` | `e2e/<kebab-name>.spec.ts` |
| `docs/feature.md` | new docs in `docs/features/` (copy by hand) |

Placeholders: `__Feature__` (PascalCase), `__feature__` (camelCase), `__route__`, `__collection__`, `__PERM__`.

The list page template uses a simple list; once Phase 0 adds `FormHeaderComponent`, `StandardTable` and
`DeleteModel` to `base/`, update `frontend-feature/module/__Feature__Board.tsx` to use them so every later
feature gets them automatically.
