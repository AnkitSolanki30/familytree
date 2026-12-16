import { expect, test } from "@playwright/test";
import { newUserWithTree } from "./helpers/auth";

// docs/features/03-trees.md and 21-settings.md — acceptance criteria
test.describe("Trees and settings", () => {
  test("create a second tree, switch between trees", async ({ page }) => {
    await newUserWithTree(page, "Arjun Sharma");
    await page.getByRole("button", { name: "Sharma Parivar" }).click();
    await page.getByRole("button", { name: "+ New tree" }).click();
    await page.getByRole("dialog").getByLabel("Tree name").fill("Verma Family");
    await page.getByRole("button", { name: "Create tree" }).click();
    await expect(page.getByTestId("home-tree-name")).toHaveText("Verma Family");

    await page.getByRole("button", { name: "Verma Family" }).click();
    await page.getByRole("button", { name: /Sharma Parivar/ }).click();
    await expect(page.getByTestId("home-tree-name")).toHaveText("Sharma Parivar");
    // the choice is remembered after a reload
    await page.reload();
    await expect(page.getByTestId("home-tree-name")).toHaveText("Sharma Parivar");
  });

  test("Owner renames the tree; a duplicate name is refused", async ({ page }) => {
    await newUserWithTree(page, "Arjun Sharma");
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("button", { name: "This tree" }).click();
    await page.getByLabel("Tree name").fill("Sharma Family");
    await page.getByRole("button", { name: "Save tree details" }).click();
    await expect(page.getByRole("button", { name: "Sharma Family" })).toBeVisible();

    await page.getByRole("button", { name: "Sharma Family" }).click();
    await page.getByRole("button", { name: "+ New tree" }).click();
    await page.getByRole("dialog").getByLabel("Tree name").fill("sharma family");
    await page.getByRole("button", { name: "Create tree" }).click();
    await expect(page.getByText("You already have a family tree with this name.")).toBeVisible();
  });

  test("delete a tree with its exact name, then restore it", async ({ page }) => {
    await newUserWithTree(page, "Arjun Sharma");
    await page.goto("/app/settings?tab=tree");
    await page.getByRole("button", { name: "Delete tree…" }).click();
    const confirm = page.getByRole("button", { name: "Delete tree", exact: true });
    await expect(confirm).toBeDisabled();
    await page.getByLabel('Type "Sharma Parivar" to confirm').fill("Sharma Parivar");
    await confirm.click();
    // no trees left → back to the first-tree screen
    await expect(page).toHaveURL(/\/app\/onboarding$/);

    await page.getByLabel("Family tree name").fill("Temporary Tree");
    await expect(page.getByLabel("Family tree name")).toHaveValue("Temporary Tree");
    await page.getByRole("button", { name: "Create my family tree" }).click();
    // Wait until it is created (onboarding is already done, so it opens Home) before leaving the page
    await expect(page).toHaveURL(/\/app\/home$/);
    await page.goto("/app/settings?tab=deleted");
    await expect(page.getByRole("cell", { name: "Sharma Parivar" })).toBeVisible();
    await page.getByRole("button", { name: "Restore" }).click();
    await expect(page.getByText(/No deleted trees/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sharma Parivar" })).toBeVisible();
  });

  test("update my name and time zone", async ({ page }) => {
    await newUserWithTree(page, "Arjun Sharma");
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByLabel("Time zone")).toHaveValue("Asia/Kolkata");
    await page.getByLabel("Name").fill("Arjun K Sharma");
    await page.getByLabel("Time zone").selectOption("Europe/London");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Your details have been saved.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Name")).toHaveValue("Arjun K Sharma");
    await expect(page.getByLabel("Time zone")).toHaveValue("Europe/London");
  });
});
