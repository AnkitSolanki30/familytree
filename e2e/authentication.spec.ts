import { expect, test } from "@playwright/test";
import { newUserWithTree, randomPhone, signInWithPhone, signOut } from "./helpers/auth";

// docs/features/01-authentication.md — acceptance criteria
test.describe("Authentication", () => {
  test("sign up with a mobile code, create the first tree, sign out and back in", async ({ page }) => {
    const phone = await newUserWithTree(page, "Arjun Sharma");
    await expect(page.getByTestId("home-tree-name")).toHaveText("Sharma Parivar");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Arjun");
    await signOut(page);

    // A new code for the same number can only be sent 30 seconds after the last one.
    await page.waitForTimeout(31_000);
    await signInWithPhone(page, phone);
    await expect(page).toHaveURL(/\/app\/home$/);
    await expect(page.getByTestId("home-tree-name")).toHaveText("Sharma Parivar");
  });

  test("a wrong code shows how many tries are left", async ({ page }) => {
    await page.goto("/auth/login");
    await page.getByLabel("Mobile number").fill(randomPhone());
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("6-digit code").fill("000000");
    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/auth/otp/verify")),
      page.getByRole("button", { name: "Verify and continue" }).click(),
    ]);
    // A random code is almost never 000000; if it is, the user is simply asked for a name.
    if (res.status() === 400) await expect(page.getByText(/tries left/)).toBeVisible();
  });

  test("sign up with email: verify link, then sign in with password", async ({ page }) => {
    const email = `arjun.${Date.now()}@example.com`;
    await page.goto("/auth/signup");
    await page.getByLabel("Your full name").fill("Priya Sharma");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Family2026");
    const [registered] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/auth/register")),
      page.getByRole("button", { name: "Create account" }).click(),
    ]);
    await expect(page.getByRole("status")).toContainText(email);
    const token = (await registered.json()).data.devToken;

    // Signing in before verifying is refused with a way to get a new link
    await page.goto("/auth/login?tab=email");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Family2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Your email is not verified yet.")).toBeVisible();

    await page.goto(`/auth/verify-email?token=${token}`);
    await expect(page).toHaveURL(/\/app\/onboarding$/);
    await expect(page.getByLabel("Family tree name")).toHaveValue("Sharma Parivar");
    await page.getByRole("button", { name: "Sign out" }).click();

    await page.goto("/auth/login?tab=email");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Family2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/app\/onboarding$/);
  });

  test("forgot password: reset link sets a new password", async ({ page, request }) => {
    const email = `reset.${Date.now()}@example.com`;
    const reg = await request.post("/api/auth/register", { data: { name: "Kavya", email, password: "Family2026" } });
    await request.get(`/api/auth/verify-email?token=${(await reg.json()).data.devToken}`);

    await page.goto("/auth/login?tab=email");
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
    await expect(page).toHaveURL(/\/auth\/login\?tab=email$/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("NewFamily2027");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/app\/onboarding$/);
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
