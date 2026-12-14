import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TreeView from "./TreeView";
import { instance } from "../../../utils/apiCalls";
import { DAD, GURU, ME, treeViewData } from "../../../../test/fixtures";
import { renderWithProviders, signedInState, viewerTree } from "../../../../test/renderWithProviders";

const mock = (data: any = treeViewData) =>
  vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
    if (url === "/tree-view") return { status: 200, data: { data } };
    if (url === "/people/search") return { status: 200, data: { data: [{ _id: DAD, name: "Suresh Sharma", relationToMe: "Father", years: "" }] } };
    if (url === "/people/options") return { status: 200, data: { data: [] } };
    throw new Error(url);
  });

describe("TreeView", () => {
  it("draws a card per person with the focus selected and lines between them", async () => {
    mock();
    const { container } = renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    expect(await screen.findByTestId(`tree-card-${ME}`)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId(`tree-card-${DAD}`)).toHaveAccessibleName("Suresh Sharma, b. 1965");
    expect(container.querySelectorAll("line.tree_line").length).toBeGreaterThanOrEqual(3);
    expect(container.querySelectorAll("line.tree_line.partner")).toHaveLength(1);
    expect(within(screen.getByTestId("tree-side-panel")).getByText("Arjun Sharma")).toBeInTheDocument();
  });

  it("selecting a card updates the side panel; centring changes the focus", async () => {
    const get = mock();
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    await userEvent.click(await screen.findByTestId(`tree-card-${DAD}`));
    const panel = screen.getByTestId("tree-side-panel");
    expect(within(panel).getByText("Suresh Sharma")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Open profile" })).toHaveAttribute("href", `/app/people/${DAD}`);
    await userEvent.click(within(panel).getByRole("button", { name: "Centre tree on Suresh" }));
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/tree-view", { params: { mode: "family", focus: DAD } }));
  });

  it("sets my home person", async () => {
    mock();
    const put = vi.spyOn(instance, "put").mockResolvedValue({ status: 200, data: { msg: "Home person saved.", data: { personId: DAD } } });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState(viewerTree) });
    await userEvent.click(await screen.findByTestId(`tree-card-${DAD}`));
    await userEvent.click(screen.getByRole("button", { name: "Open the tree here every time" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith("/trees/current/my-home-person", { personId: DAD }));
  });

  it("mode and generations change the request", async () => {
    const get = mock();
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    await screen.findByTestId(`tree-card-${ME}`);
    await userEvent.click(screen.getByRole("button", { name: "Ancestors" }));
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/tree-view", expect.objectContaining({ params: expect.objectContaining({ mode: "pedigree", focus: ME }) })));
    await userEvent.selectOptions(screen.getByLabelText("Generations to show"), "2");
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/tree-view", expect.objectContaining({ params: expect.objectContaining({ mode: "pedigree" }) })));
  });

  it("find a person focuses them", async () => {
    const get = mock();
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    await screen.findByTestId(`tree-card-${ME}`);
    await userEvent.type(screen.getByLabelText("Find a person in the tree"), "sur");
    const list = await screen.findByRole("listbox", { name: "Matching people" });
    await userEvent.click(within(list).getByRole("button", { name: /Suresh Sharma/ }));
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/tree-view", expect.objectContaining({ params: expect.objectContaining({ focus: DAD }) })));
  });

  it("shows the not-linked tray with a Link action", async () => {
    mock();
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    const tray = await screen.findByTestId("unconnected-tray");
    expect(within(tray).getByRole("link", { name: "Guru Ji" })).toHaveAttribute("href", `/app/people/${GURU}`);
    await userEvent.click(within(tray).getByRole("button", { name: "Link Guru Ji to someone" }));
    expect(screen.getByRole("dialog", { name: "Link Guru Ji to someone" })).toBeInTheDocument();
  });

  it("viewers get no add or link actions", async () => {
    mock();
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState(viewerTree) });
    await screen.findByTestId(`tree-card-${ME}`);
    expect(screen.queryByRole("link", { name: "Add person" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add relative" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Link Guru Ji/ })).not.toBeInTheDocument();
  });

  it("empty tree invites you to add yourself", async () => {
    mock({ ...treeViewData, focusId: null, nodes: [], parentChild: [], partnerships: [], unconnected: [], total: 0, roots: [] });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    expect(await screen.findByRole("link", { name: "Add yourself" })).toHaveAttribute("href", "/app/people/add?isSelf=1");
  });

  it("family friends are listed beside the tree, with who they know", async () => {
    mock({ ...treeViewData, friends: [{ _id: "f1", name: "Mitra Joshi", years: "", friendOf: [{ _id: ME, name: "Arjun Sharma" }] }] });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    const tray = await screen.findByTestId("friends-tray");
    expect(within(tray).getByRole("link", { name: "Mitra Joshi" })).toHaveAttribute("href", "/app/people/f1");
    expect(within(tray).getByText("Friend of Arjun Sharma")).toBeInTheDocument();
    expect(screen.queryByTestId("tree-card-f1")).not.toBeInTheDocument();
  });

  it("a tree with only family friends shows the empty state and names them", async () => {
    mock({ ...treeViewData, focusId: null, nodes: [], parentChild: [], partnerships: [], unconnected: [], roots: [], total: 1, friends: [{ _id: "f1", name: "Mitra Joshi", years: "", friendOf: [] }] });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    expect(await screen.findByText("Your tree is empty")).toBeInTheDocument();
    expect(screen.getByText(/Family friends in this tree: Mitra Joshi/)).toBeInTheDocument();
  });

  it("a person without a name gets a red card", async () => {
    mock({ ...treeViewData, nodes: treeViewData.nodes.map((n) => (n._id === DAD ? { ...n, name: "Unknown Sharma", nameUnknown: true } : n)) });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    const card = await screen.findByTestId(`tree-card-${DAD}`);
    expect(card).toHaveClass("name_unknown");
    expect(card).toHaveAccessibleName(/name not known/);
  });

  it("an unnamed person who is not linked yet is red in the 'Not linked yet' list; side panel shows the badge", async () => {
    mock({
      ...treeViewData,
      nodes: treeViewData.nodes.map((n) => (n._id === DAD ? { ...n, nameUnknown: true } : n)),
      unconnected: [{ _id: GURU, name: "Unknown", years: "", nameUnknown: true }],
    });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    const item = await screen.findByTestId("tray-name-unknown");
    expect(item).toHaveClass("tray_name_unknown");
    expect(within(item).getByRole("link", { name: "Unknown" })).toBeInTheDocument();
    await userEvent.click(screen.getByTestId(`tree-card-${DAD}`));
    expect(within(screen.getByTestId("tree-side-panel")).getByTestId("side-name-unknown")).toHaveTextContent("Name not known");
  });

  it("the generations list goes up to the tree's generations; by default all are shown", async () => {
    const get = mock({ ...treeViewData, generations: 5, totalGenerations: 5 });
    renderWithProviders(<TreeView />, { route: "/app/tree", path: "/app/tree", state: signedInState() });
    const select = await screen.findByLabelText("Generations to show");
    expect(get.mock.calls[0][1]).toEqual({ params: { mode: "family" } });
    expect(select).toHaveValue("5");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "2 generations",
      "3 generations",
      "4 generations",
      "5 generations (all)",
    ]);
    await userEvent.selectOptions(select, "3");
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/tree-view", { params: { mode: "family", generations: 3 } }));
  });
});
