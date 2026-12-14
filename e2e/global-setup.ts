import { createRequire } from "node:module";
import path from "node:path";

/** Empties the e2e database before the run so every run starts clean. */
export default async function globalSetup() {
  const url = process.env.E2E_MONGO_URL || "mongodb://127.0.0.1:27017/familytree_e2e";
  if (!/familytree_e2e/.test(url)) throw new Error("Refusing to wipe a database that is not the e2e database.");
  const require = createRequire(path.join(process.cwd(), "familytree-backend", "package.json"));
  const mongoose = require("mongoose");
  await mongoose.connect(url);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
