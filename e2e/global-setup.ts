import { createRequire } from "node:module";
import path from "node:path";

/**
 * Empties the e2e database before the run so every run starts clean, then adds the super admin the
 * tests use (the API also creates it at start-up; this covers the API having started first).
 */
export default async function globalSetup() {
  const url = process.env.E2E_MONGO_URL || "mongodb://127.0.0.1:27017/familytree_e2e";
  if (!/familytree_e2e/.test(url)) throw new Error("Refusing to wipe a database that is not the e2e database.");
  const require = createRequire(path.join(process.cwd(), "familytree-backend", "package.json"));
  const mongoose = require("mongoose");
  await mongoose.connect(url);
  await mongoose.connection.dropDatabase();
  const bcrypt = require("bcryptjs");
  await mongoose.connection.collection("users").insertOne({
    name: "E2E Admin",
    email: "e2e.admin@example.com",
    emailVerified: true,
    passwordHash: await bcrypt.hash("E2eAdmin2026", 4),
    userType: "ADMIN",
    adminRole: "super_admin",
    authProviders: ["email"],
    status: "active",
    mustChangePassword: false,
    failedLogins: 0,
    language: "en",
    timeZone: "Asia/Kolkata",
    dateFormat: "DD MMM YYYY",
    onboarding: { step: 0, completed: false },
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await mongoose.disconnect();
}
