# FamilyTree

Private, collaborative family tree web app (desktop browsers), built for Indian families first.

| Part | Folder | Stack |
| --- | --- | --- |
| Family website | `familytree-frontend/` | React 19 + TypeScript + Vite + Redux + react-bootstrap |
| Admin console | `familytree-admin/` | Same stack; separate app for super admins ([README](familytree-admin/README.md)) |
| API | `familytree-backend/` | Node.js + NestJS 12 + Mongoose 8 |
| Database | – | MongoDB (local install) |
| Browser tests | `e2e/` | Playwright |

Requirements: [SRS](https://claude.ai/artifact/XcjqoCp8vgigEAP4kQRTHH) · Design: [desktop pages](https://claude.ai/artifact/EJJwexXssXDbd5uVXWrt8E)

## Prerequisites

- Node.js 24 or newer (`node -v`)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (e.g. `brew services start mongodb-community`)

## First-time setup

```bash
npm run setup                    # installs root, backend, frontend and admin packages and creates .env files
npx playwright install chromium  # only needed for browser tests
```

If the Playwright browser download is not possible, browser tests can use the Google Chrome already installed:
`PW_CHANNEL=chrome npm run test:e2e` (on Windows PowerShell: `$env:PW_CHANNEL="chrome"; npm run test:e2e`).

`npm run setup` creates `familytree-backend/.env` (with a random `JWT_SECRET`), `familytree-frontend/.env` and
`familytree-admin/.env` from the `.env.example` files. It never overwrites an existing `.env`.

To use the admin console locally, add a super admin to `familytree-backend/.env` and restart the API:

```bash
SUPER_ADMIN_EMAIL=you@example.com
SUPER_ADMIN_PASSWORD=ChooseAStrong1   # used only when that account is first created
```

## Run (one command)

```bash
npm run dev
```

- Family website: http://localhost:5175
- Admin console: http://localhost:5176
- API: http://localhost:4000/api (health check: `/api/health`)

Both apps call `/api`, and Vite forwards it to the API, so there is no CORS setup in development.

**Signing up:** people request login (name, email, mobile). A super admin approves the request in the admin
console and shares the temporary password it shows; the person must choose their own password at first sign-in.

## Test

```bash
npm test               # backend unit + API tests, website and admin component tests
npm run test:e2e       # browser tests (starts the API and both apps against the familytree_e2e database)
npm run test:everything
```

Backend API tests use an in-memory MongoDB (downloaded once by `mongodb-memory-server`), so they never
touch your data. See [docs/TESTING.md](docs/TESTING.md).

## Build for production

```bash
npm run build          # familytree-backend/dist, familytree-frontend/dist and familytree-admin/dist
```

## Documentation

| Doc | What it covers |
| --- | --- |
| [docs/PHASES.md](docs/PHASES.md) | Build order: phases, features in each, exit criteria |
| [docs/features/](docs/features/) | One doc per feature: requirements, API, screens, rules, test cases |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Folder structure, coding rules, frontend ↔ backend contract |
| [docs/TESTING.md](docs/TESTING.md) | Test layers, conventions and "definition of done" |
| `familytree-backend/CLAUDE.md`, `familytree-frontend/CLAUDE.md`, `familytree-admin/README.md` | Short rule sheets for each app |

## Add a feature

```bash
npm run new:feature -- LifeEvents --route life-events --perm PEOPLE
```

Creates the backend module, frontend screens, Redux files, validations and test files from `templates/`,
then prints the manual registration steps.

## Going live

GitHub runs all tests on every change (`.github/workflows/ci.yml`); Render deploys the API, the website and the
admin console only after they pass (`render.yaml`). Step-by-step: **[DEPLOY.md](DEPLOY.md)**.
