// Creates .env files from the examples if they don't exist yet, with a random JWT secret.
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const pairs = [
  ["familytree-backend/.env.example", "familytree-backend/.env"],
  ["familytree-frontend/.env.example", "familytree-frontend/.env"],
  ["familytree-admin/.env.example", "familytree-admin/.env"],
];

for (const [example, target] of pairs) {
  if (existsSync(target)) {
    console.log(`kept existing ${target}`);
    continue;
  }
  copyFileSync(example, target);
  if (target.includes("backend")) {
    const secret = randomBytes(48).toString("hex");
    writeFileSync(target, readFileSync(target, "utf8").replace("JWT_SECRET=change-me", `JWT_SECRET=${secret}`));
  }
  console.log(`created ${target}`);
}
