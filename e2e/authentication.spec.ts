import { expect, test } from "@playwright/test";
import { approvedAccount, choosePassword, E2E_ADMIN, newUserWithTree, randomPhone, signInWithPassword, signOut } from "./helpers/auth";

const ADMIN_URL = "http://localhost:5176";

// docs/features/01-authentication.md and 24-admin-panel.md — acceptance criteria
test.describe("Authentication", () => {
  test("request login → admin approves in the admin console → first sign-in → choose password → home", async ({ page, browser }) => {
    const email = `kavya.${Date.now()}@example.com`;

    // 1. Request login on the family site
    await page.goto("/auth/login");
    await expect(page.getByRole("tab")).toHaveCount(0);
    await page.getByRole("link", { name: "Request login" }).click();
    await page.getByLabel("Full name").fill("Kavya Sharma");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mobile number").fill(randomPhone());
    await page.getByRole("button", { name: "Request login" }).click();
    await expect(page.getByRole("heading", { name: "Request sent" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText(email);

    // Signing in before approval does not work
    await signInWithPassword(page, email, "Anything2026");
    await expect(page).toHaveURL(/\/auth\/login$/);

    // 2. The super admin approves it in the separate admin console
    const adminContext = await browser.newContext({ baseURL: ADMIN_URL });
    const admin = await adminContext.newPage();
    await admin.goto("/login");
    await admin.getByLabel("Email").fill(E2E_ADMIN.email);
    await admin.getByLabel("Password").fill(E2E_ADMIN.password);
    await admin.getByRole("button", { name: "Sign in" }).click();
    await expect(admin.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: /Access requests/ }).click();
    await expect(admin.getByRole("heading", { name: "Access requests" })).toBeVisible();
    await admin.getByLabel("Search requests").fill(email);
    await admin.getByRole("button", { name: "Approve Kavya Sharma" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
    const tempPassword = (await admin.getByTestId("temp-password").textContent())!.trim();
    expect(tempPassword).toMatch(/^\w{4}-\w{4}-\w{4}$/);
    await adminContext.close();

    // 3. First sign-in with the temporary password must choose a new password first
    await signInWithPassword(page, email, tempPassword);
    await expect(page).toHaveURL(/\/auth\/change-password$/);
    await page.goto("/app/home");
    await expect(page).toHaveURL(/\/auth\/change-password$/);
    await choosePassword(page, tempPassword, "Kavya2027");
    await expect(page).toHaveURL(/\/app\/onboarding$/);
    await expect(page.getByLabel("Family tree name")).toHaveValue("Sharma Parivar");

    // 4. Sign out; the temporary password no longer works, the new one does
    await page.getByRole("button", { name: "Sign out" }).click();
    await signInWithPassword(page, email, tempPassword);
    await expect(page).toHaveURL(/\/auth\/login$/);
    await signInWithPassword(page, email, "Kavya2027");
    await expect(page).toHaveURL(/\/app\/onboarding$/);
  });

  test("a family member cannot sign in to the admin console", async ({ page, browser }) => {
    const account = await approvedAccount(page, "Rohan Verma");
    const adminContext = await browser.newContext({ baseURL: ADMIN_URL });
    const admin = await adminContext.newPage();
    await admin.goto("/login");
    await admin.getByLabel("Email").fill(account.email);
    await admin.getByLabel("Password").fill(account.tempPassword);
    await admin.getByRole("button", { name: "Sign in" }).click();
    await expect(admin.getByText("Email or password is wrong.")).toBeVisible();
    await expect(admin).toHaveURL(/\/login$/);
    await admin.goto("/access-requests");
    await expect(admin).toHaveURL(/\/login$/);
    await adminContext.close();
  });

  test("forgot password: reset link sets a new password", async ({ page }) => {
    const email = await newUserWithTree(page, "Kavya Patel");
    await signOut(page);

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await page.getByLabel("Email").fill(email);
    const [sent] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/auth/forgot-password")),
      page.getByRole("button", { name: "Send reset link" }).click(),
    ]);
    await expect(page.getByRole("status")).toContainText("we have sent a link");
    const token = (await sent.json()).data.devToken;

    await page.goto(`/auth/reset-password?token=${token}`);
    await page.getByLabel("New password").fill("NewFamily2027");
    await page.getByLabel("Type it again").fill("NewFamily2027");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page).toHaveURL(/\/auth\/login$/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("NewFamily2027");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/app\/home$/);
  });

  test("signing out in one tab signs out the other tabs", async ({ context }) => {
    const first = await context.newPage();
    await newUserWithTree(first, "Rohan Verma", "Verma Family");
    const second = await context.newPage();
    await second.goto("/app/home");
    await expect(second.getByTestId("home-tree-name")).toHaveText("Verma Family");
    await signOut(first);
    await expect(second).toHaveURL(/\/auth\/login$/);
  });
});
