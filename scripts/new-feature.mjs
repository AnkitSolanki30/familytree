#!/usr/bin/env node
/**
 * Creates the files for a new feature from /templates so every feature has the same shape.
 *
 *   npm run new:feature -- LifeEvents --route life-events --perm PEOPLE
 *
 * Name     PascalCase feature name (frontend folder name). Backend folder = camelCase.
 * --route  URL segment (default: kebab-case of the name)
 * --perm   permission prefix in fixtures/permissions.ts, e.g. PEOPLE -> PEOPLE_VIEW/CREATE/EDIT/DELETE
 *
 * The script never overwrites existing files. It prints the manual steps still needed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith("--"));
const opt = (key) => {
  const i = args.indexOf(`--${key}`);
  return i >= 0 ? args[i + 1] : undefined;
};

if (!name || !/^[A-Z][A-Za-z0-9]+$/.test(name)) {
  console.error("Usage: npm run new:feature -- <PascalCaseName> [--route kebab-route] [--perm PERMISSION_PREFIX]");
  process.exit(1);
}

const camel = name[0].toLowerCase() + name.slice(1);
const kebab = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
const snake = name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toUpperCase();
const route = opt("route") || kebab;
const perm = opt("perm") || snake;
const collection = camel.toLowerCase();

const replace = (text) =>
  text
    .replaceAll("__Feature__", name)
    .replaceAll("__feature__", camel)
    .replaceAll("__route__", route)
    .replaceAll("__collection__", collection)
    .replaceAll("__PERM__", perm);

const written = [];
const skipped = [];
const copyFile = (src, dest) => {
  if (existsSync(dest)) {
    skipped.push(relative(root, dest));
    return;
  }
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, replace(readFileSync(src, "utf8")));
  written.push(relative(root, dest));
};
const walk = (dir) =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));

// Backend
const beTpl = join(root, "templates/backend-feature");
const beDir = join(root, "familytree-backend/src/modules", camel);
for (const file of walk(beTpl)) {
  const rel = replace(relative(beTpl, file));
  if (rel.endsWith(".e2e-spec.ts")) copyFile(file, join(root, "familytree-backend/test", rel));
  else copyFile(file, join(beDir, rel));
}

// Frontend
const feTpl = join(root, "templates/frontend-feature");
const feSrc = join(root, "familytree-frontend/src");
for (const file of walk(feTpl)) {
  const rel = relative(feTpl, file);
  const [folder, ...rest] = rel.split("/");
  const fileName = replace(rest.join("/"));
  if (folder === "module") copyFile(file, join(feSrc, "modules/UserModule", name, fileName));
  if (folder === "redux") copyFile(file, join(feSrc, "redux/UserModule", name, fileName));
  if (folder === "validations") copyFile(file, join(feSrc, "utils/validations", fileName));
}

// Browser test
copyFile(join(root, "templates/e2e-feature.spec.ts"), join(root, "e2e", `${kebab}.spec.ts`));

console.log(`\nCreated ${written.length} files:`);
written.forEach((f) => console.log("  + " + f));
if (skipped.length) {
  console.log(`\nSkipped (already exist):`);
  skipped.forEach((f) => console.log("  = " + f));
}
console.log(`
Still to do by hand (see docs/ARCHITECTURE.md, "Adding a feature"):
  1. Backend: add ${perm}_VIEW/CREATE/EDIT/DELETE to src/fixtures/permissions.ts and to the right roles.
  2. Backend: add messages.${camel}.{list,details,created,updated,deleted} to src/shared/utils/messages.ts.
  3. Backend: import ${name}Module in src/app.module.ts.
  4. Frontend: same permission strings in src/constants/RolesPermission.ts.
  5. Frontend: register ${camel} slice in src/redux/rootReducer.ts; add the route to src/constants/RouteUrls.ts,
     the route file, and the sidebar.
  6. Fill in the feature doc's acceptance criteria as tests (API, component and e2e).
`);
