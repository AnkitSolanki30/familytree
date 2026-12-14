import { expect, test } from "@playwright/test";

test.describe("Service status page", () => {
  test("web app, API and database are connected", async ({ page }) => {
    await page.goto("/status");
    await expect(page.getByRole("heading", { name: "FamilyTree" })).toBeVisible();
    await expect(page.getByTestId("status-api")).toHaveText("up");
    await expect(page.getByTestId("status-db")).toHaveText("up");
  });

  test("signed-out visitors are sent to sign in", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/auth\/login$/);
    await page.goto("/app/home");
    await expect(page).toHaveURL(/\/auth\/login$/);
  });
});
