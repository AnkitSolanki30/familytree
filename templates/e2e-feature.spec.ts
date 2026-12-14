// Goes to e2e/__feature__.spec.ts — one test per acceptance criterion in docs/features/<NN>-__feature__.md
import { expect, test } from "@playwright/test";

test.describe("__Feature__", () => {
  test("page opens", async ({ page }) => {
    await page.goto("/app/__route__");
    await expect(page.getByRole("heading", { name: "__Feature__" })).toBeVisible();
  });
});
