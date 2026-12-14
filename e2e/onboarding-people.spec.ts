import { expect, test } from "@playwright/test";
import { newUserWithFamily, newUserWithTree, randomPhone, signInWithPhone, signOut } from "./helpers/auth";


test.describe("Onboarding wizard", () => {
  test("full wizard: Home shows the family and the tree draws parents as a couple, spouse and 2 children", async ({ page }) => {
    await newUserWithFamily(page);
    await expect(page.getByTestId("home-people-count")).toHaveText("6");
    await expect(page.getByTestId("home-generations")).toHaveText("3");

    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/tree$/);
    for (const name of ["Arjun Sharma", "Suresh Sharma", "Anita Verma", "Priya", "Aarav Sharma", "Kiara Sharma"]) {
      await expect(page.getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    // Parents drawn on the same row, children one row below me.
    const box = async (n: string) => (await page.getByRole("button", { name: new RegExp(`^${n}`) }).boundingBox())!;
    const dad = await box("Suresh Sharma");
    const mom = await box("Anita Verma");
    const me = await box("Arjun Sharma");
    const kid = await box("Aarav Sharma");
    expect(Math.abs(dad.y - mom.y)).toBeLessThan(2);
    expect(me.y).toBeGreaterThan(dad.y);
    expect(kid.y).toBeGreaterThan(me.y);
  });

  test("going Back to parents and editing updates them (no duplicate, no error)", async ({ page }) => {
    const phone = randomPhone();
    await signInWithPhone(page, phone, "Ankit Solanki");
    await page.getByRole("button", { name: "Create my family tree" }).click();
    await page.getByRole("radio", { name: "Male", exact: true }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Father's first name").fill("Manubhai");
    await page.getByLabel("Mother's first name").fill("Kalpanaben");
    await page.getByLabel("Mother's last name").fill("Jadhav");
    await page.getByLabel("Birth year (optional)").first().fill("1960");
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: /Spouse/ })).toBeVisible();

    // Back to parents: the saved answers are shown and can be changed.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByLabel("Father's first name")).toHaveValue("Manubhai");
    await expect(page.getByLabel("Father's last name")).toHaveValue("Solanki");
    await expect(page.getByLabel("Mother's last name")).toHaveValue("Jadhav");
    await page.getByLabel("Father's first name").fill("Manubhai K");
    await page.getByLabel("Birth year (optional)").nth(1).fill("1964");
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: /Spouse/ })).toBeVisible();
    await expect(page.getByText(/already has a father and a mother/)).toHaveCount(0);

    // Back twice to "About you", change my birth place, then forward again.
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
    await page.getByLabel("Birth place (optional)").fill("Ahmedabad");
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByLabel("Father's first name")).toHaveValue("Manubhai K");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Go to my family tree" }).click();

    // Still exactly three people: me and my two parents.
    await expect(page.getByTestId("home-people-count")).toHaveText("3");
    await page.getByRole("link", { name: "People", exact: true }).click();
    await expect(page.getByRole("link", { name: "Manubhai K Solanki" })).toBeVisible();
    await page.getByRole("link", { name: "Kalpanaben Jadhav" }).click();
    await expect(page.getByText("b. 1964")).toBeVisible();
  });

  test("leaving at step 3 and coming back later resumes at step 3", async ({ page }) => {
    const phone = randomPhone();
    await signInWithPhone(page, phone, "Meera Iyer");
    await page.getByRole("button", { name: "Create my family tree" }).click();
    await page.getByRole("radio", { name: "Female", exact: true }).click();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: "Your parents" })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: /Spouse/ })).toBeVisible();

    // Come back later (still signed in) to any page: the wizard opens where it stopped.
    await page.goto("/auth/login");
    await page.goto("/app/home");
    await expect(page).toHaveURL(/\/app\/onboarding$/);
    await expect(page.getByRole("heading", { name: /Spouse/ })).toBeVisible();
  });

  test("Skip → Home with only me suggests 'Add your parents', which opens the form with Father", async ({ page }) => {
    await newUserWithTree(page, "Kabir Singh");
    // Skipped before adding myself: the first step is to add me.
    await expect(page.getByTestId("home-suggestions")).toContainText("Add the first person");
    await page.getByRole("link", { name: /Add the first person/ }).click();
    await expect(page.getByRole("heading", { name: "Add yourself" })).toBeVisible();
    await page.getByLabel("First name").fill("Kabir");
    await page.getByLabel("Last name").fill("Singh");
    await page.getByRole("radio", { name: "Male", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("You");

    await page.getByRole("link", { name: "Home" }).click();
    const parents = page.getByRole("link", { name: /Add your parents/ });
    await expect(parents).toBeVisible();
    await parents.click();
    await expect(page.getByRole("radio", { name: "Father", exact: true })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("radio", { name: "Male", exact: true })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel("Last name")).toHaveValue("Singh");
  });
});

test.describe("People, relationships and profile", () => {
  test("add a son with the other parent → he appears under the couple; grandparent profile reads 'Your grandfather'", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Priya" }).click();
    await page.getByRole("link", { name: "+ Son" }).click();
    await expect(page.getByLabel("Other parent")).toHaveValue(/.+/);
    await page.getByLabel("First name").fill("Vihaan");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-name")).toContainText("Vihaan Sharma");
    await expect(page.getByTestId("profile-relation")).toHaveText("Your son");

    // Add my grandfather (father of my father) with a death date.
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Suresh Sharma" }).click();
    await page.getByRole("link", { name: "+ Father" }).click();
    await page.getByLabel("First name").fill("Ramesh");
    await page.getByRole("radio", { name: "Deceased", exact: true }).click();
    await page.getByLabel("Birth date year").fill("1938");
    await page.getByLabel("Death date year").fill("2010");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("Your grandfather");
    await expect(page.getByText(/about 72 years at death/)).toBeVisible();

    // Add a life event; it appears in the timeline in date order.
    await page.getByRole("button", { name: "+ Add life event" }).click();
    await page.getByLabel("Type").selectOption("job");
    await page.getByLabel("Title").fill("Joined the railways");
    await page.getByLabel("Date year").fill("1960");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    const items = page.getByTestId("profile-timeline").locator("li .fw-semibold");
    await expect(items).toHaveText(["Born", "Joined the railways", "Died"]);

    // Tree: Vihaan is drawn under me and Priya.
    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    await page.getByRole("button", { name: "Descendants" }).click();
    await expect(page.getByRole("button", { name: "Descendants" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Updating…")).toHaveCount(0);
    // Vihaan is drawn one row below me (poll: the view re-fits after loading).
    await expect
      .poll(async () => {
        const me = await page.getByRole("button", { name: /, you$/ }).boundingBox();
        const vihaan = await page.getByRole("button", { name: /^Vihaan Sharma/ }).boundingBox();
        return me && vihaan ? vihaan.y - me.y : 0;
      })
      .toBeGreaterThan(20);
  });

  test("a loop is blocked with a clear message", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Aarav Sharma" }).click();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByText("Link to someone in the tree").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Person in this tree").fill("Suresh");
    await dialog.getByRole("option").getByRole("button", { name: /Suresh Sharma/ }).click();
    await dialog.getByRole("radio", { name: "Child", exact: true }).click();
    await dialog.getByRole("button", { name: "Link" }).click();
    await expect(page.getByText("This would make a person their own ancestor.")).toBeVisible();
  });

  test("unconnected person: tray in the tree, link them, delete and restore from the bin", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Add person" }).click();
    await page.getByLabel("First name").fill("Guru");
    await page.getByLabel("Last name").fill("Ji");
    await page.getByRole("radio", { name: "Male", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Not linked to anyone yet")).toBeVisible();

    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    const tray = page.getByTestId("unconnected-tray");
    await expect(tray).toContainText("Guru Ji");
    await tray.getByRole("button", { name: "Link Guru Ji to someone" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Person in this tree").fill("Suresh");
    await dialog.getByRole("option").getByRole("button", { name: /Suresh Sharma/ }).click();
    await dialog.getByRole("radio", { name: "Parent", exact: true }).click();
    // Suresh's wife is chosen as the other parent by default.
    await expect(dialog.getByLabel("Other parent")).toHaveValue(/.+/);
    await expect(dialog.getByText(/Anita Verma will also be linked as Guru Ji's parent/)).toBeVisible();
    await dialog.getByRole("button", { name: "Link" }).click();
    await expect(page.getByText(/Anita Verma was also linked as the other parent/)).toBeVisible();
    await expect(page.getByTestId("unconnected-tray")).toHaveCount(0);

    // Delete Guru and restore him from the bin.
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Guru Ji" }).click();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByText("Delete person").click();
    await expect(page.getByRole("dialog")).toContainText("with 2 relationship links");
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/app\/people$/);
    await expect(page.getByRole("link", { name: "Guru Ji" })).toHaveCount(0);
    await page.getByRole("tab", { name: "Bin" }).click();
    await page.getByRole("button", { name: "Restore Guru Ji" }).click();
    await expect(page.getByText("The bin is empty.")).toBeVisible();
    await page.getByRole("tab", { name: "All people" }).click();
    await page.getByRole("link", { name: "Guru Ji" }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("Your brother");
  });

  test("search with Ctrl+K opens a profile", async ({ page }) => {
    await newUserWithFamily(page);
    await expect(page.getByTestId("home-people-count")).toHaveText("6");
    const box = page.getByRole("combobox", { name: "Search people" });
    await page.keyboard.press("Control+k");
    await expect(box).toBeFocused();
    await page.keyboard.type("kiara");
    await page.getByRole("option", { name: /Kiara Sharma/ }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("Your daughter");
    await signOut(page);
  });

  test("family friend: added as a friend of me, kept out of the tree, listed beside it", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Arjun Sharma" }).click();
    await page.getByRole("link", { name: "+ Friend" }).click();
    await expect(page.getByText(/added as a family friend/)).toBeVisible();
    await page.getByLabel("First name").fill("Mitra");
    await page.getByLabel("Last name").fill("Joshi");
    await page.getByRole("radio", { name: "Male", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("Your friend");
    await expect(page.getByTestId("profile-friend-badge")).toBeVisible();
    await expect(page.getByRole("link", { name: "View in tree" })).toHaveCount(0);

    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    const tray = page.getByTestId("friends-tray");
    await expect(tray).toContainText("Mitra Joshi");
    await expect(tray).toContainText("Friend of Arjun Sharma");
    await expect(page.getByRole("button", { name: /^Mitra Joshi/ })).toHaveCount(0);
    await expect(page.getByTestId("unconnected-tray")).toHaveCount(0);

    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByLabel("Show").selectOption("friends");
    await expect(page.getByRole("link", { name: "Mitra Joshi" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Arjun Sharma" })).toHaveCount(0);
  });

  test("change the order of children: profile list and tree follow it; dated child stays in birth order", async ({ page }) => {
    await newUserWithFamily(page); // children Aarav, Kiara (no birth dates)
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Arjun Sharma" }).click();
    await page.getByRole("link", { name: "+ Son" }).click();
    await page.getByLabel("First name").fill("Vihaan");
    await page.getByLabel("Birth date year").fill("2015");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("Your son");

    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Arjun Sharma" }).click();
    await page.getByRole("button", { name: "Change order of children" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("listitem").locator(".fw-semibold")).toHaveText(["Aarav Sharma", "Kiara Sharma", "Vihaan Sharma"]);
    await dialog.getByRole("button", { name: "Move Kiara Sharma up" }).click();
    await expect(dialog.getByRole("listitem").locator(".fw-semibold")).toHaveText(["Kiara Sharma", "Aarav Sharma", "Vihaan Sharma"]);
    await dialog.getByRole("button", { name: "Save order" }).click();
    await expect(dialog).toHaveCount(0);

    // Profile list (children are the links in the Children group, in order).
    const childLinks = page.locator(".family_group", { hasText: "Children (3)" }).locator("li a");
    await expect(childLinks).toHaveText(["Kiara Sharma", "Aarav Sharma", "Vihaan Sharma"]);

    // Tree: drawn left to right in the same order.
    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    await page.getByRole("button", { name: "Descendants" }).click();
    await expect(page.getByText("Updating…")).toHaveCount(0);
    await expect
      .poll(async () => {
        const xs = [];
        for (const n of ["Kiara Sharma", "Aarav Sharma", "Vihaan Sharma"]) {
          const b = await page.getByRole("button", { name: new RegExp(`^${n}`) }).boundingBox();
          xs.push(b ? b.x : NaN);
        }
        return xs[0] < xs[1] && xs[1] < xs[2];
      })
      .toBe(true);
  });

  test("add a spouse with 'Save & add another', then a son: the new spouse is the other parent", async ({ page }) => {
    await newUserWithTree(page, "Jitendra Solanki");
    await page.getByRole("link", { name: /Add the first person/ }).click();
    await page.getByLabel("First name").fill("Jitendra");
    await page.getByLabel("Last name").fill("Solanki");
    await page.getByRole("radio", { name: "Male", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-relation")).toHaveText("You");

    await page.getByRole("link", { name: "+ Spouse" }).click();
    await page.getByLabel("First name").fill("Meena");
    await page.getByLabel("Last name").fill("Parmar");
    await page.getByRole("button", { name: "Save & add another" }).click();
    await expect(page.getByLabel("First name")).toHaveValue("");

    await page.getByRole("radio", { name: "Son", exact: true }).click();
    await expect(page.getByLabel("Other parent").locator("option:checked")).toHaveText("Meena Parmar");
    await expect(page.getByLabel("Last name")).toHaveValue("Solanki");
    await page.getByLabel("First name").fill("Rahul");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-name")).toContainText("Rahul Solanki");
    const parents = page.locator(".family_group", { hasText: "Parents" }).locator("li a");
    await expect(parents).toHaveText(["Jitendra Solanki", "Meena Parmar"]);
  });

  test("'I don't remember the name': saved as Unknown with a red row and card, then named", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Arjun Sharma" }).click();
    await page.getByRole("link", { name: "+ Brother" }).click();
    await page.getByLabel("I don't remember the name").check();
    await expect(page.getByLabel("First name")).toBeDisabled();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-name")).toContainText("Unknown Sharma");
    await expect(page.getByTestId("profile-name-unknown")).toBeVisible();

    await page.getByRole("link", { name: "People", exact: true }).click();
    const row = page.getByTestId("row-name-unknown");
    await expect(row).toContainText("Unknown Sharma");
    await expect(row.locator("td").first()).toHaveCSS("background-color", "rgb(253, 232, 228)");
    await page.screenshot({ path: "/tmp/shots/name-unknown-list.png" });

    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    await expect(page.getByRole("button", { name: /^Unknown Sharma.*name not known/ })).toHaveCSS("background-color", "rgb(253, 232, 228)");
    await page.screenshot({ path: "/tmp/shots/name-unknown-tree.png" });

    // Add the name later: the highlight goes away.
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Unknown Sharma" }).click();
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.getByLabel("I don't remember the name").uncheck();
    await page.getByLabel("First name").fill("Ravi");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-name")).toContainText("Ravi Sharma");
    await expect(page.getByTestId("profile-name-unknown")).toHaveCount(0);
  });

  test("an unnamed person not linked to anyone is red in the tree's 'Not linked yet' list", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Add person" }).click();
    await page.getByLabel("I don't remember the name").check();
    await page.getByRole("radio", { name: "Female", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-name-unknown")).toBeVisible();

    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    const item = page.getByTestId("tray-name-unknown");
    await expect(item).toContainText("Unknown");
    await expect(item).toHaveCSS("background-color", "rgb(253, 232, 228)");
    await page.screenshot({ path: "/tmp/shots/name-unknown-tray.png" });

    // Once linked, the person is drawn in the tree as a red card.
    await item.getByRole("button", { name: /Link Unknown to someone/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Person in this tree").fill("Arjun");
    await dialog.getByRole("option").getByRole("button", { name: /Arjun Sharma/ }).click();
    await dialog.getByRole("radio", { name: "Parent", exact: true }).click();
    await dialog.getByRole("button", { name: "Link" }).click();
    await expect(page.getByRole("button", { name: /^Unknown.*name not known/ })).toHaveCSS("background-color", "rgb(253, 232, 228)");
  });

  test("the tree opens with all generations; the list goes up to the tree's generations", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "People", exact: true }).click();
    // Grandfather on top → 5 rows: Ramesh, Suresh, Arjun, Aarav, Aarav's son.
    await page.getByRole("link", { name: "Suresh Sharma" }).click();
    await page.getByRole("link", { name: "+ Father" }).click();
    await page.getByLabel("First name").fill("Ramesh");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Aarav Sharma" }).click();
    await page.getByRole("link", { name: "+ Son" }).click();
    await page.getByLabel("I don't remember the name").check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("profile-name")).toContainText("Unknown Sharma");

    // The tree opens with all 5 generations, so the unnamed great-grandchild is shown (red).
    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    const select = page.getByLabel("Generations to show");
    await expect(select).toHaveValue("5");
    await expect(select.locator("option")).toHaveText(["2 generations", "3 generations", "4 generations", "5 generations (all)"]);
    await expect(page.getByRole("button", { name: /^Ramesh Sharma/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Unknown Sharma.*name not known/ })).toBeVisible();
    await page.screenshot({ path: "/tmp/shots/all-generations.png" });

    // Choosing fewer generations hides the last row.
    await select.selectOption("4");
    await expect(page.getByRole("button", { name: /^Unknown Sharma/ })).toHaveCount(0);
  });

  test("tree: scroll moves around, Ctrl + scroll zooms", async ({ page }) => {
    await newUserWithFamily(page);
    await page.getByRole("link", { name: "Family tree", exact: true }).click();
    const card = page.getByRole("button", { name: /^Suresh Sharma/ });
    await expect(card).toBeVisible();
    const tree = page.getByRole("region", { name: /tree/ });
    const box = (await tree.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const scrollY = await page.evaluate(() => window.scrollY);

    const a = (await card.boundingBox())!;
    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await card.boundingBox())!.y).toBeLessThan(a.y - 100);
    const b = (await card.boundingBox())!;
    expect(Math.round(b.width)).toBe(Math.round(a.width)); // no zoom
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY); // page did not scroll

    await page.keyboard.down("Control");
    await page.mouse.wheel(0, 200);
    await page.keyboard.up("Control");
    await expect.poll(async () => (await card.boundingBox())!.width).toBeLessThan(b.width - 10);
  });

  test("Home 'Your family' shows only parents, me, my spouse and my children", async ({ page }) => {
    await newUserWithFamily(page);
    // Add a grandfather, a sister and an unrelated person: none of them belong on Home.
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Suresh Sharma" }).click();
    await page.getByRole("link", { name: "+ Father" }).click();
    // Wait for the form to finish loading the person we add to (it fills the last name).
    await expect(page.getByLabel("Last name")).toHaveValue("Sharma");
    await page.getByLabel("First name").fill("Ramesh");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Ramesh Sharma" })).toBeVisible();
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Arjun Sharma" }).click();
    await page.getByRole("link", { name: "+ Sister" }).click();
    await expect(page.getByLabel("Last name")).toHaveValue("Sharma");
    await page.getByLabel("First name").fill("Kavya");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Kavya Sharma" })).toBeVisible();
    await page.getByRole("link", { name: "People", exact: true }).click();
    await page.getByRole("link", { name: "Add person" }).click();
    await page.getByLabel("I don't remember the name").check();
    await page.getByRole("radio", { name: "Male", exact: true }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    // Let the save finish (it opens the new profile) before going Home, or it pulls us back.
    await expect(page.getByText("Unknown isn't linked to anyone.")).toBeVisible();

    await page.getByRole("link", { name: "Home" }).click();
    const mini = page.getByRole("region", { name: "Mini family tree" });
    await expect(mini.getByRole("button")).toHaveCount(6);
    for (const n of ["Suresh Sharma", "Anita Verma", "Arjun Sharma", "Priya", "Aarav Sharma", "Kiara Sharma"]) {
      await expect(mini.getByRole("button", { name: new RegExp(`^${n}`) })).toHaveCount(1);
    }
    for (const n of ["Ramesh Sharma", "Kavya Sharma", "Unknown"]) {
      await expect(mini.getByRole("button", { name: new RegExp(`^${n}`) })).toHaveCount(0);
    }
    await mini.screenshot({ path: "/tmp/shots/home-mini.png" });
  });
});
