import { screen, within } from "@testing-library/react";
import HomeBoard from "./HomeBoard";
import { instance } from "../../../utils/apiCalls";
import { ME, treeViewData } from "../../../../test/fixtures";
import { ownerTree, renderWithProviders, signedInState, viewerTree } from "../../../../test/renderWithProviders";

const soon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
const dashboard = {
  stats: { people: 4, peopleThisMonth: 3, generations: 2, earliestYear: 1965, members: 2 },
  me: ME,
  suggestions: [
    { code: "add_spouse", title: "Add your spouse", personId: ME, relation: "spouse" },
    { code: "add_parents", title: "Add Suresh's parents", personId: "dad", relation: "father" },
  ],
  recentActivity: [{ _id: "a1", actor: { name: "Owner" }, description: "Added Guru Ji", createdAt: new Date().toISOString() }],
  upcoming: [{ kind: "birthday", personIds: [ME], title: "Arjun Sharma's birthday", date: soon, daysAway: 2, years: 35 }],
};

const mock = (dash: any = dashboard, tv: any = treeViewData) =>
  vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
    if (url === "/dashboard") return { status: 200, data: { data: dash } };
    if (url === "/tree-view") return { status: 200, data: { data: tv } };
    throw new Error(url);
  });

describe("HomeBoard", () => {
  it("shows stats, mini tree, suggestions, activity and coming up", async () => {
    mock();
    renderWithProviders(<HomeBoard />, { state: signedInState() });
    expect(await screen.findByTestId("home-people-count")).toHaveTextContent("4");
    expect(screen.getByText("+3 this month · 250 on free plan")).toBeInTheDocument();
    expect(screen.getByTestId("home-generations")).toHaveTextContent("2");
    expect(screen.getByText("Earliest known: 1965")).toBeInTheDocument();
    expect(screen.getByTestId("home-tree-name")).toHaveTextContent("Sharma Parivar");
    expect(await screen.findByRole("region", { name: "Mini family tree" })).toBeInTheDocument();
    const s = screen.getByTestId("home-suggestions");
    expect(within(s).getByRole("link", { name: /Add your spouse/ })).toHaveAttribute("href", `/app/people/add?relativeOf=${ME}&relation=spouse`);
    expect(within(screen.getByTestId("home-activity")).getByText("Added Guru Ji")).toBeInTheDocument();
    expect(within(screen.getByTestId("home-upcoming")).getByText(/turns 35 · in 2 days/)).toBeInTheDocument();
  });

  it("empty tree: invites adding yourself; viewers see no suggestions", async () => {
    mock({ ...dashboard, suggestions: [{ code: "add_person", title: "Add the first person to your tree", personId: null, relation: null }], upcoming: [], recentActivity: [] }, { ...treeViewData, nodes: [] });
    renderWithProviders(<HomeBoard />, { state: signedInState(viewerTree) });
    expect(await screen.findByText(/No one in the tree yet/)).toBeInTheDocument();
    expect(screen.queryByTestId("home-suggestions")).not.toBeInTheDocument();
    expect(screen.getByText(/Add full birth dates/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add person" })).not.toBeInTheDocument();
  });

  it("'Your family' asks for the immediate family centred on me", async () => {
    const get = mock();
    renderWithProviders(<HomeBoard />, { state: signedInState({ ...ownerTree, myPerson: ME }) });
    await screen.findByRole("region", { name: "Mini family tree" });
    expect(get).toHaveBeenCalledWith("/tree-view", { params: { mode: "immediate", focus: ME } });
  });
});
