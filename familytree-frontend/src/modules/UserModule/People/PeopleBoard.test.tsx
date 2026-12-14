import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PeopleBoard from "./PeopleBoard";
import { instance } from "../../../utils/apiCalls";
import { ok } from "../../../../test/apiMocks";
import { renderWithProviders, signedInState, viewerTree, ownerTree } from "../../../../test/renderWithProviders";

const rows = [
  { _id: "p1", name: "Arjun Sharma", initials: "AS", gender: "male", years: "b. 1992", isLiving: true, birthPlace: "Jaipur", generation: 2, relationToMe: "You", completeness: 80, unconnected: false },
  { _id: "p2", name: "Guru Ji", initials: "GJ", gender: "male", years: "", isLiving: true, birthPlace: "", generation: 1, relationToMe: "Not related in this tree", completeness: 20, unconnected: true },
];
const listBody = {
  data: rows,
  meta: { currentPage: 1, recordsPerPage: 25, totalRecords: 2, totalPages: 1 },
  summary: { total: 2, living: 2, deceased: 0, unconnected: 1 },
  filters: { gotras: ["Bharadwaj"], generations: [1, 2] },
};

const tree = { ...ownerTree, myPerson: "p1" };

describe("PeopleBoard", () => {
  it("lists people with summary, relation and not-linked badge", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: listBody });
    renderWithProviders(<PeopleBoard />, { route: "/app/people", state: signedInState(tree) });
    expect(await screen.findByRole("link", { name: "Arjun Sharma" })).toHaveAttribute("href", "/app/people/p1");
    expect(screen.getByTestId("people-summary")).toHaveTextContent("2 people · 2 living · 0 deceased · 1 not linked");
    expect(within(screen.getByRole("table")).getByText("Not linked")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add person" })).toBeInTheDocument();
  });

  it("search and filters call the API with the right query", async () => {
    const get = vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: listBody });
    renderWithProviders(<PeopleBoard />, { route: "/app/people", state: signedInState(tree) });
    await screen.findByRole("link", { name: "Arjun Sharma" });
    await userEvent.type(screen.getByLabelText("Search"), "guru");
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/people", { params: expect.objectContaining({ search: "guru", page: 1 }) }));
    await userEvent.selectOptions(screen.getByLabelText("Branch"), "father");
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/people", { params: expect.objectContaining({ branch: "father", search: "guru" }) }));
    await userEvent.click(screen.getByLabelText("Not linked"));
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/people", { params: expect.objectContaining({ unconnected: "true" }) }));
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/people", { params: { sortBy: "name", page: 1, limit: 25 } }));
  });

  it("empty state", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { ...listBody, data: [], summary: { total: 0, living: 0, deceased: 0, unconnected: 0 } } });
    renderWithProviders(<PeopleBoard />, { route: "/app/people", state: signedInState(tree) });
    expect(await screen.findByText(/No people yet/)).toBeInTheDocument();
  });

  it("bin: restore a person", async () => {
    vi.spyOn(instance, "get").mockImplementation(async (url: string) =>
      url === "/people/bin"
        ? { status: 200, data: { data: [{ _id: "d1", name: "Old Person", years: "", deletedAt: new Date().toISOString(), daysLeft: 30 }] } }
        : { status: 200, data: listBody },
    );
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(200, { _id: "d1" }));
    renderWithProviders(<PeopleBoard />, { route: "/app/people?tab=bin", state: signedInState(tree) });
    expect(await screen.findByText("Old Person")).toBeInTheDocument();
    expect(screen.getByText(/30 days left/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Restore Old Person" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/people/d1/restore"));
  });

  it("viewers cannot add people or open the bin", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: listBody });
    renderWithProviders(<PeopleBoard />, { route: "/app/people?tab=bin", state: signedInState(viewerTree) });
    expect(await screen.findByRole("link", { name: "Arjun Sharma" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Add person" })).not.toBeInTheDocument();
    expect(screen.queryByText("Bin")).not.toBeInTheDocument();
  });

  it("Show: Family friends filters the list; friends get a badge and no generation", async () => {
    const friend = { ...rows[1], _id: "f1", name: "Mitra Joshi", isFamilyFriend: true, unconnected: false, generation: null };
    const get = vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { ...listBody, data: [friend], summary: { ...listBody.summary, friends: 1 } } });
    renderWithProviders(<PeopleBoard />, { route: "/app/people", state: signedInState(tree) });
    expect(await screen.findByRole("link", { name: "Mitra Joshi" })).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getByText("Family friend")).toBeInTheDocument();
    expect(screen.getByTestId("people-summary")).toHaveTextContent("1 family friend");
    await userEvent.selectOptions(screen.getByLabelText("Show"), "friends");
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/people", { params: expect.objectContaining({ circle: "friends" }) }));
  });

  it("people without a name have a red row and a badge", async () => {
    const unknown = { ...rows[0], _id: "u1", name: "Unknown Solanki", nameUnknown: true, relationToMe: "Brother" };
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { ...listBody, data: [unknown, rows[1]], summary: { ...listBody.summary, nameUnknown: 1 } } });
    renderWithProviders(<PeopleBoard />, { route: "/app/people", state: signedInState(tree) });
    const row = await screen.findByTestId("row-name-unknown");
    expect(row).toHaveClass("name_unknown_row");
    expect(within(row).getByText("Name not known")).toHaveClass("ft_badge", "red");
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByTestId("people-summary")).toHaveTextContent("1 without a name");
    expect(screen.getByRole("option", { name: "Name" })).toBeInTheDocument();
  });
});
