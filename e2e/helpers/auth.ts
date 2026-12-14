import { expect, Page } from "@playwright/test";

/** A random valid Indian mobile number (unique per test). */
export const randomPhone = () => `9${Math.floor(100000000 + Math.random() * 899999999)}`;

/** Signs up (or in) with a mobile code. The API returns the code in development/test mode. */
export async function signInWithPhone(page: Page, phone: string, name?: string) {
  await page.goto("/auth/login");
  await page.getByLabel("Mobile number").fill(phone);
  const [sent] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/auth/otp/request")),
    page.getByRole("button", { name: "Send code" }).click(),
  ]);
  expect(sent.status(), "OTP request should succeed").toBe(200);
  const code = (await sent.json()).data.devCode as string;
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Verify and continue" }).click();
  if (name) {
    await page.getByLabel("Your full name").fill(name);
    await page.getByRole("button", { name: "Create account" }).click();
  }
}

/** New user with one tree who skips the rest of the setup wizard, ending on Home. */
export async function newUserWithTree(page: Page, name = "Arjun Sharma", treeName?: string) {
  const phone = randomPhone();
  await signInWithPhone(page, phone, name);
  await expect(page).toHaveURL(/\/app\/onboarding$/);
  if (treeName) await page.getByLabel("Family tree name").fill(treeName);
  await page.getByRole("button", { name: "Create my family tree" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/\/app\/home$/);
  return phone;
}

/**
 * New user who completes the wizard: me (male, 1992) + parents + spouse + children.
 * Ends on Home. Returns the phone number.
 */
export async function newUserWithFamily(page: Page, name = "Arjun Sharma") {
  const phone = randomPhone();
  await signInWithPhone(page, phone, name);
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
  return phone;
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/auth\/login$/);
}
