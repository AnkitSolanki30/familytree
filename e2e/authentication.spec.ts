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

  test("forgot password → super admin sets a temporary password in the admin console → sign in → choose password", async ({ page, browser }) => {
    const email = await newUserWithTree(page, "Kavya Patel");
    await signOut(page);

    // 1. Ask for a new password on the family site
    await page.getByRole("link", { name: "Forgot password?" }).click();
    // Wait for the new page: the sign-in page has an "Email" field too
    await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Ask for a new password" }).click();
    await expect(page.getByRole("status")).toContainText("our admin will set a temporary password");

    // 2. The super admin sets a temporary password from Access requests → Password resets
    const adminContext = await browser.newContext({ baseURL: ADMIN_URL });
    const admin = await adminContext.newPage();
    await admin.goto("/login");
    await admin.getByLabel("Email").fill(E2E_ADMIN.email);
    await admin.getByLabel("Password").fill(E2E_ADMIN.password);
    await admin.getByRole("button", { name: "Sign in" }).click();
    await admin.getByRole("link", { name: /Password resets waiting/ }).click();
    await expect(admin.getByRole("navigation", { name: "Request type" }).getByRole("link", { name: /Password resets/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await admin.getByLabel("Search password resets").fill(email);
    await admin.getByRole("button", { name: "Set a temporary password for Kavya Patel" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Set temporary password" }).click();
    const temp = (await admin.getByTestId("temp-password").textContent())!.trim();
    await adminContext.close();

    // 3. The old password no longer works; the temporary one leads to "Choose your password"
    await signInWithPassword(page, email, "Family2026");
    await expect(page).toHaveURL(/\/auth\/login$/);
    await signInWithPassword(page, email, temp);
    await choosePassword(page, temp, "NewFamily2027");
    await expect(page).toHaveURL(/\/app\/home$/);
  });

  test("change password in Settings with the current one: old password refused, new one works", async ({ page }) => {
    const email = await newUserWithTree(page, "Meera Joshi");
    await page.goto("/app/settings?tab=account");
    const section = page.getByRole("region", { name: "Change password" });
    await section.getByLabel("Current password", { exact: true }).fill("Wrong2026");
    await section.getByLabel("New password", { exact: true }).fill("NewFamily2027");
    await section.getByLabel("Confirm new password").fill("NewFamily2027");
    await section.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Your current password is not right.")).toBeVisible();

    await section.getByLabel("Current password", { exact: true }).fill("Family2026");
    await section.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText(/signed out on your other devices/)).toBeVisible();
    await expect(section.getByLabel("Current password", { exact: true })).toHaveValue("");

    // Still signed in here with the new session
    await page.reload();
    await expect(page).toHaveURL(/\/app\/settings/);

    await signOut(page);
    await signInWithPassword(page, email, "Family2026");
    await expect(page).toHaveURL(/\/auth\/login$/);
    await signInWithPassword(page, email, "NewFamily2027");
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
