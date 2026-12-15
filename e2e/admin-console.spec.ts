import { Browser, expect, test } from "@playwright/test";
import { E2E_ADMIN, newUserWithTree, signInWithPassword, signOut } from "./helpers/auth";

const ADMIN_URL = "http://localhost:5176";

async function adminPage(browser: Browser) {
  const context = await browser.newContext({ baseURL: ADMIN_URL });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Password").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  return { context, page };
}

// docs/features/24-admin-panel.md — Part B
test.describe("Admin console", () => {
  test("block a family member: signed out at once and cannot sign in; unblock lets them back", async ({ page, browser }) => {
    const email = await newUserWithTree(page, "Meera Iyer", "Iyer Family");
    const { context, page: admin } = await adminPage(browser);

    await admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Users" }).click();
    await admin.getByLabel("Search users").fill(email);
    await admin.getByRole("button", { name: "Block Meera Iyer" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Block" }).click();
    await expect(admin.getByText("Blocked", { exact: true }).first()).toBeVisible();

    // The family member's open session ends on the next action
    await page.reload();
    await expect(page).toHaveURL(/\/auth\/login$/);
    await signInWithPassword(page, email, "Family2026");
    await expect(page.getByText(/blocked/i)).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login$/);

    // The tree still shows on the admin Trees page
    await admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Trees" }).click();
    await admin.getByLabel("Search trees").fill("Iyer Family");
    await expect(admin.getByRole("button", { name: "Show members of Iyer Family" })).toBeVisible();

    await admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Users" }).click();
    await admin.getByLabel("Search users").fill(email);
    await admin.getByRole("button", { name: "Unblock Meera Iyer" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Unblock" }).click();
    await signInWithPassword(page, email, "Family2026");
    await expect(page).toHaveURL(/\/app\/home$/);

    // Both actions are in the audit log
    await admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Audit log" }).click();
    await expect(admin.getByRole("table")).toContainText("User blocked");
    await expect(admin.getByRole("table")).toContainText("User unblocked");
    await context.close();
  });

  test("a new temporary password from the admin replaces a forgotten one", async ({ page, browser }) => {
    const email = await newUserWithTree(page, "Kabir Singh");
    await signOut(page);
    const { context, page: admin } = await adminPage(browser);
    await admin.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Users" }).click();
    await admin.getByLabel("Search users").fill(email);
    await admin.getByRole("button", { name: "New temporary password for Kabir Singh" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Create temporary password" }).click();
    const temp = (await admin.getByTestId("temp-password").textContent())!.trim();
    await context.close();

    await signInWithPassword(page, email, temp);
    await expect(page).toHaveURL(/\/auth\/change-password$/);
  });
});
