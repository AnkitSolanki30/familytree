import { expect, Page } from "@playwright/test";

/** Signs in to the admin console's API as the super admin created for the e2e run (see playwright.config.ts). */
export const E2E_ADMIN = { email: "e2e.admin@example.com", password: "E2eAdmin2026" };

/** A random valid Indian mobile number (unique per test). */
export const randomPhone = () => `9${Math.floor(100000000 + Math.random() * 899999999)}`;

let userCounter = 0;

/**
 * Request login → the admin approves it (through the API) → returns the new account's email and
 * temporary password. The browser part of each test then signs in with it.
 */
export async function approvedAccount(page: Page, name: string) {
  userCounter += 1;
  const email = `user${userCounter}.${Date.now()}@example.com`;
  const request = await page.request.post("/api/auth/access-request", { data: { name, email, phone: randomPhone() } });
  expect(request.status(), "access request should be saved").toBe(201);
  const admin = await page.request.post("/api/admin/auth/login", { data: E2E_ADMIN });
  expect(admin.status(), "e2e super admin should sign in").toBe(200);
  const adminToken = (await admin.json()).data.token as string;
  const approve = await page.request.post(`/api/admin/access-requests/${(await request.json()).data._id}/approve`, {
    headers: { Authorization: adminToken },
  });
  expect(approve.status(), "approval should succeed").toBe(200);
  return { email, tempPassword: (await approve.json()).data.tempPassword as string };
}

export async function signInWithPassword(page: Page, email: string, password: string) {
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Fills "Choose your password" after the first sign-in. */
export async function choosePassword(page: Page, current: string, next = "Family2026") {
  await expect(page).toHaveURL(/\/auth\/change-password$/);
  await page.getByLabel("Current password").fill(current);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password").fill(next);
  await page.getByRole("button", { name: "Save and continue" }).click();
}

/** A brand-new approved user who has signed in and chosen a password; ends at the setup wizard. */
export async function signInAsNewUser(page: Page, name: string) {
  const account = await approvedAccount(page, name);
  await signInWithPassword(page, account.email, account.tempPassword);
  await choosePassword(page, account.tempPassword);
  await expect(page).toHaveURL(/\/app\/onboarding$/);
  return account.email;
}

/** New user with one tree who skips the rest of the setup wizard, ending on Home. */
export async function newUserWithTree(page: Page, name = "Arjun Sharma", treeName?: string) {
  const email = await signInAsNewUser(page, name);
  if (treeName) await page.getByLabel("Family tree name").fill(treeName);
  await page.getByRole("button", { name: "Create my family tree" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/\/app\/home$/);
  return email;
}

/**
 * New user who completes the wizard: me (male, 1992) + parents + spouse + children.
 * Ends on Home. Returns the email.
 */
export async function newUserWithFamily(page: Page, name = "Arjun Sharma") {
  const email = await signInAsNewUser(page, name);
  await page.getByRole("button", { name: "Create my family tree" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  await page.getByRole("radio", { name: "Male", exact: true }).click();
  await page.getByLabel("Birth date (optional) year").fill("1992");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Your parents" })).toBeVisible();
  await page.getByLabel("Father's first name").fill("Suresh");
  await page.getByLabel("Mother's first name").fill("Anita");
  await page.getByLabel("Mother's last name").fill("Verma");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: /Spouse/ })).toBeVisible();
  await page.getByLabel("Spouse's first name").fill("Priya");
  await page.getByRole("button", { name: "+ Add a child" }).click();
  await page.getByLabel("Child 1 first name").fill("Aarav");
  await page.getByRole("radio", { name: "Son", exact: true }).click();
  await page.getByRole("button", { name: "+ Add a child" }).click();
  await page.getByLabel("Child 2 first name").fill("Kiara");
  await page.getByRole("radio", { name: "Daughter", exact: true }).nth(1).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Your family tree is ready" })).toBeVisible();
  await page.getByRole("button", { name: "Go to my family tree" }).click();
  await expect(page).toHaveURL(/\/app\/home$/);
  return email;
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/auth\/login$/);
}
