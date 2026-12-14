import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OnboardingWizard from "./OnboardingWizard";
import { instance } from "../../../utils/apiCalls";
import { ok } from "../../../../test/apiMocks";
import { DAD, ME, MOM, profileOfMe, SON, treeViewData, WIFE } from "../../../../test/fixtures";
import { ownerTree, renderWithProviders, testUser } from "../../../../test/renderWithProviders";

const newTree = { ...ownerTree, myPerson: null };
const state = (tree: any, step: number) => ({
  common: { userProfile: { ...testUser, onboarding: { step, completed: false, treeId: tree?._id } }, trees: tree ? [tree] : [], currentTree: tree, permissions: tree?.permissions ?? [], searchText: "" },
});

const render = (tree: any, step: number) =>
  renderWithProviders(<OnboardingWizard />, {
    route: "/app/onboarding",
    path: "/app/onboarding",
    state: state(tree, step),
    extraRoutes: [{ path: "/app/home", element: <div>Home page</div> }],
  });

/** Saved people by id (what GET /people/:id returns as data.person). */
const people: Record<string, any> = {
  [DAD]: { _id: DAD, firstName: "Manubhai", lastName: "Solanki", gender: "male", isLiving: true, birth: { date: { year: 1960, accuracy: "exact" } } },
  [MOM]: { _id: MOM, firstName: "Kalpanaben", lastName: "Jadhav", gender: "female", isLiving: true, birth: { date: { year: 1964, month: 5, day: 2, accuracy: "exact" } } },
  [WIFE]: { _id: WIFE, firstName: "Priya", lastName: "", gender: "female", isLiving: true, birth: { date: null } },
  [SON]: { _id: SON, firstName: "Aarav", lastName: "Sharma", gender: "male", isLiving: true, birth: { date: { year: 2021, accuracy: "exact" } } },
};

const mockGets = (me: any = null) =>
  vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
    if (url === "/trees/current") return { status: 200, data: { data: { ...ownerTree, myPerson: me ? ME : null } } };
    if (url === `/people/${ME}`) return { status: 200, data: { data: me } };
    const id = url.startsWith("/people/") ? url.slice(8) : "";
    if (people[id]) return { status: 200, data: { data: { person: people[id] } } };
    if (url === "/tree-view") return { status: 200, data: { data: treeViewData } };
    throw new Error(url);
  });

describe("OnboardingWizard", () => {
  it("without a tree it starts by naming the tree", () => {
    render(null, 0);
    expect(screen.getByLabelText("Family tree name")).toBeInTheDocument();
    expect(screen.getByText("Your tree").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.queryByRole("button", { name: "Skip for now" })).not.toBeInTheDocument();
  });

  it("step 1 validates, then creates me (isSelf) and moves to parents", async () => {
    mockGets();
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: ME }, { warnings: [] }));
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, testUser));
    render(newTree, 1);
    expect(screen.getByLabelText("First name")).toHaveValue("Arjun");
    expect(screen.getByLabelText("Last name")).toHaveValue("Sharma");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Choose a gender")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("radio", { name: "Male" }));
    await userEvent.type(screen.getByLabelText("Birth date (optional) year"), "1992");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: "Your parents" })).toBeInTheDocument();
    expect(post.mock.calls[0][1]).toMatchObject({ firstName: "Arjun", lastName: "Sharma", gender: "male", isSelf: true, birth: { date: { year: 1992 } } });
    expect(put).toHaveBeenCalledWith("/users/me/onboarding", { step: 2 });
    expect(screen.getByLabelText("Father's last name")).toHaveValue("Sharma");
  });

  it("step 2 adds the parents filled in, as relatives of me", async () => {
    mockGets({ ...profileOfMe, family: { ...profileOfMe.family, parents: [] } });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "x" }, { warnings: [] }));
    vi.spyOn(instance, "put").mockResolvedValue(ok(200, testUser));
    render({ ...ownerTree, myPerson: ME }, 2);
    await userEvent.type(await screen.findByLabelText("Father's first name"), "Suresh");
    await userEvent.type(screen.getByLabelText("Mother's first name"), "Anita");
    await userEvent.type(screen.getAllByLabelText("Birth year (optional)")[0], "1965");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: /Spouse/ })).toBeInTheDocument();
    expect(post.mock.calls.map((c) => (c[1] as any).relativeOf)).toEqual([
      { personId: ME, relation: "father" },
      { personId: ME, relation: "mother" },
    ]);
    expect(post.mock.calls[0][1]).toMatchObject({ firstName: "Suresh", gender: "male", birth: { date: { year: 1965 } } });
  });

  it("saved parents are shown filled in; editing and Next updates them instead of adding them again", async () => {
    mockGets(profileOfMe);
    const post = vi.spyOn(instance, "post");
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, {}, { warnings: [] }));
    render({ ...ownerTree, myPerson: ME }, 2);
    expect(await screen.findByLabelText("Father's first name")).toHaveValue("Manubhai");
    expect(screen.getByLabelText("Mother's last name")).toHaveValue("Jadhav");
    expect(screen.getAllByLabelText("Birth year (optional)")[1]).toHaveValue("1964");
    expect(screen.getByText(/update the parents you already added/)).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText("Father's first name"));
    await userEvent.type(screen.getByLabelText("Father's first name"), "Manubhai K");
    await userEvent.clear(screen.getAllByLabelText("Birth year (optional)")[1]);
    await userEvent.type(screen.getAllByLabelText("Birth year (optional)")[1], "1965");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: /Spouse/ })).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledWith(`/people/${DAD}`, { firstName: "Manubhai K" });
    // The saved day and month are kept when only the year changes.
    expect(put).toHaveBeenCalledWith(`/people/${MOM}`, { birth: { date: { year: 1965, month: 5, day: 2, accuracy: "exact" } } });
  });

  it("Next without changes saves nothing; a saved parent's name can't be emptied", async () => {
    mockGets(profileOfMe);
    const post = vi.spyOn(instance, "post");
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, {}, { warnings: [] }));
    render({ ...ownerTree, myPerson: ME }, 2);
    await userEvent.clear(await screen.findByLabelText("Father's first name"));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText(/To remove this parent, open their profile/)).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Father's first name"), "Manubhai");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: /Spouse/ })).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(put.mock.calls.filter((c) => String(c[0]).startsWith("/people/"))).toHaveLength(0);
  });

  it("Back from step 2 shows my saved details and updates me", async () => {
    mockGets({ ...profileOfMe, person: { ...profileOfMe.person, birth: { date: { year: 1992, month: 3, day: 15, accuracy: "exact" }, place: "Jaipur" } } });
    const post = vi.spyOn(instance, "post");
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, {}, { warnings: [] }));
    render({ ...ownerTree, myPerson: ME }, 2);
    await screen.findByLabelText("Father's first name");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Birth place (optional)")).toHaveValue("Jaipur");
    expect(screen.getByLabelText("Birth date (optional) year")).toHaveValue("1992");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(`/people/${ME}`, expect.objectContaining({ firstName: "Arjun" })));
    expect(post).not.toHaveBeenCalled();
  });

  it("step 3 with a saved spouse and child: edits update them, a new child is added with the spouse as other parent", async () => {
    mockGets(profileOfMe);
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "kid2" }, { warnings: [] }));
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, {}, { warnings: [] }));
    render({ ...ownerTree, myPerson: ME }, 3);
    expect(await screen.findByLabelText("Spouse's first name")).toHaveValue("Priya");
    expect(screen.getByLabelText("Child 1 first name")).toHaveValue("Aarav");
    expect(screen.queryByRole("button", { name: "Remove child 1" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Spouse's last name"), "Sharma");
    await userEvent.click(screen.getByRole("button", { name: "+ Add a child" }));
    await userEvent.type(screen.getByLabelText("Child 2 first name"), "Kiara");
    await userEvent.click(screen.getAllByRole("radio", { name: "Daughter" })[1]);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: "Your family tree is ready" })).toBeInTheDocument();
    expect(put).toHaveBeenCalledWith(`/people/${WIFE}`, { lastName: "Sharma" });
    expect(put.mock.calls.some((c) => c[0] === `/people/${SON}`)).toBe(false);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toMatchObject({ firstName: "Kiara", relativeOf: { personId: ME, relation: "daughter", otherParentId: WIFE } });
  });

  it("step 3 adds a spouse and children with the spouse as other parent", async () => {
    mockGets({ ...profileOfMe, family: { ...profileOfMe.family, partners: [], children: [] } });
    const post = vi.spyOn(instance, "post").mockImplementation(async (_url: string, body: any) => ok(201, { _id: body.relativeOf.relation === "spouse" ? "wife1" : "kid" }, { warnings: [] }));
    vi.spyOn(instance, "put").mockResolvedValue(ok(200, testUser));
    render({ ...ownerTree, myPerson: ME }, 3);
    await userEvent.type(await screen.findByLabelText("Spouse's first name"), "Priya");
    await userEvent.click(screen.getByRole("button", { name: "+ Add a child" }));
    await userEvent.type(screen.getByLabelText("Child 1 first name"), "Aarav");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Choose one")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Son" }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: "Your family tree is ready" })).toBeInTheDocument();
    expect(post.mock.calls[0][1]).toMatchObject({ firstName: "Priya", gender: "female", relativeOf: { relation: "spouse" } });
    expect(post.mock.calls[1][1]).toMatchObject({ firstName: "Aarav", relativeOf: { personId: ME, relation: "son", otherParentId: "wife1" } });
    expect(await screen.findByRole("region", { name: "Your tree so far" })).toBeInTheDocument();
  });

  it("Skip for now finishes onboarding and opens Home", async () => {
    mockGets();
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, { ...testUser, onboarding: { step: 4, completed: true } }));
    render(newTree, 1);
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(await screen.findByText("Home page")).toBeInTheDocument();
    await waitFor(() => expect(put).toHaveBeenCalledWith("/users/me/onboarding", { step: 4, completed: true }));
  });
});
