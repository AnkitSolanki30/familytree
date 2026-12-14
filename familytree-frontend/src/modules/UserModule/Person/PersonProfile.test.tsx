import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PersonProfile from "./PersonProfile";
import { instance } from "../../../utils/apiCalls";
import { mockGet, ok } from "../../../../test/apiMocks";
import { DAD, ME, MOM, profileOfMe } from "../../../../test/fixtures";
import { renderWithProviders, signedInState, viewerTree } from "../../../../test/renderWithProviders";

const render = (state = signedInState(), id = ME) =>
  renderWithProviders(<PersonProfile />, {
    route: `/app/people/${id}`,
    path: "/app/people/:personId",
    state,
    extraRoutes: [{ path: "/app/people", element: <div>People page</div> }],
  });

describe("PersonProfile", () => {
  it("shows the header, timeline in order and family with relations", async () => {
    mockGet({ [`/people/${ME}`]: { data: profileOfMe } });
    render();
    expect(await screen.findByTestId("profile-name")).toHaveTextContent("Arjun Sharma");
    expect(screen.getByTestId("profile-relation")).toHaveTextContent("You");
    expect(screen.getByText("· 34 years")).toBeInTheDocument();
    const items = within(screen.getByTestId("profile-timeline")).getAllByRole("listitem");
    expect(items.map((i) => i.querySelector(".fw-semibold")?.textContent)).toEqual(["Born", "Graduated", "Married Priya Sharma", "Aarav Sharma was born"]);
    expect(screen.getByRole("link", { name: "Suresh Sharma" })).toHaveAttribute("href", `/app/people/${DAD}`);
    expect(screen.getByText("Wife")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View in tree" })).toHaveAttribute("href", `/app/tree?focus=${ME}`);
    expect(screen.getByText("Profile 80% complete")).toBeInTheDocument();
  });

  it("viewers see no Edit, Unlink or add links", async () => {
    mockGet({ [`/people/${ME}`]: { data: profileOfMe } });
    render(signedInState(viewerTree));
    await screen.findByTestId("profile-name");
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Remove link/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "+ Son" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "More actions" })).not.toBeInTheDocument();
  });

  it("deletes after confirming and goes to People", async () => {
    mockGet({ [`/people/${ME}`]: { data: profileOfMe }, "/trees/current": { data: {} } });
    const del = vi.spyOn(instance, "delete").mockResolvedValue(ok(200, { _id: ME }));
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    await userEvent.click(screen.getByText("Delete person"));
    expect(screen.getByText(/move to the bin with 4 relationship links and 1 life event/)).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("People page")).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith(`/people/${ME}`);
  });

  it("unlinks a relative", async () => {
    mockGet({ [`/people/${ME}`]: { data: profileOfMe } });
    const del = vi.spyOn(instance, "delete").mockResolvedValue(ok(200, {}));
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "Remove link to Priya Sharma" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove link" }));
    await waitFor(() => expect(del).toHaveBeenCalledWith("/relationships/partnerships/p1"));
  });

  it("adds a life event (type is required)", async () => {
    mockGet({ [`/people/${ME}`]: { data: profileOfMe } });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, {}));
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "+ Add life event" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await within(dialog).findByText("Choose a type of life event.")).toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText("Type"), "job");
    await userEvent.type(within(dialog).getByLabelText("Title"), "Engineer");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`/people/${ME}/events`, expect.objectContaining({ type: "job", title: "Engineer" })));
  });

  it("shows details and history tabs", async () => {
    mockGet({
      [`/people/${ME}`]: { data: profileOfMe },
      "/activity": { data: [{ _id: "a1", actor: { name: "Owner" }, description: "Updated Arjun Sharma", createdAt: "2026-12-01T10:00:00Z", changes: [{ field: "gotra", from: null, to: "Bharadwaj" }] }] },
    });
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("tab", { name: "Details" }));
    expect(screen.getByText("Bharadwaj")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "History" }));
    expect(await screen.findByText(/Updated Arjun Sharma/)).toBeInTheDocument();
    expect(screen.getByText("gotra: — → Bharadwaj")).toBeInTheDocument();
  });

  it("shows not found for a person in another tree", async () => {
    vi.spyOn(instance, "get").mockRejectedValue(Object.assign(new Error("404"), { response: { status: 404 } }));
    render();
    expect(await screen.findByText("Person not found")).toBeInTheDocument();
  });

  it("family friend: badge, friends list with unlink, no 'View in tree'", async () => {
    const friendProfile = {
      ...profileOfMe,
      isMe: false,
      relationToMe: "Friend",
      person: { ...profileOfMe.person, _id: "f1", name: "Mitra Joshi", isFamilyFriend: true },
      family: { parents: [], partners: [], children: [], siblings: [], friends: [{ _id: ME, name: "Arjun Sharma", initials: "AS", relationToMe: "You", friendshipId: "fs1" }] },
      timeline: [],
      lifeEvents: [],
    };
    mockGet({ "/people/f1": { data: friendProfile } });
    const del = vi.spyOn(instance, "delete").mockResolvedValue(ok(200, {}));
    render(signedInState(), "f1");
    expect(await screen.findByTestId("profile-friend-badge")).toHaveTextContent("Family friend");
    expect(screen.getByTestId("profile-relation")).toHaveTextContent("Your friend");
    expect(screen.queryByText("Not linked to anyone yet")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View in tree" })).not.toBeInTheDocument();
    expect(within(screen.getByTestId("profile-friends")).getByRole("link", { name: "Arjun Sharma" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove link to Arjun Sharma" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove link" }));
    await waitFor(() => expect(del).toHaveBeenCalledWith("/relationships/friends/fs1"));
  });

  it("links someone as a friend from the Link dialog", async () => {
    mockGet({ [`/people/${ME}`]: { data: profileOfMe }, "/people/options": { data: [{ _id: "f9", name: "Mitra Joshi", years: "" }] } });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, {}, { warnings: [] }));
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "More actions" }));
    await userEvent.click(screen.getByText("Link to someone in the tree"));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByLabelText("Person in this tree"));
    await userEvent.click(await within(dialog).findByRole("button", { name: /Mitra Joshi/ }));
    await userEvent.click(within(dialog).getByRole("radio", { name: "Friend" }));
    expect(within(dialog).queryByLabelText("Relationship type")).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Link" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/relationships/friends", { personAId: ME, personBId: "f9" }));
  });

  it("Change order: undated children move with the arrows, dated ones stay in birth order; saves the new order", async () => {
    const kid = (id: string, name: string, years: string, birthSort: number | null) => ({
      _id: id, name, initials: name[0], gender: "male", years, isLiving: true, relationToMe: "Son", birthSort, linkId: `l_${id}`, type: "biological",
    });
    const withKids = {
      ...profileOfMe,
      family: {
        ...profileOfMe.family,
        children: [kid("a", "Aditya", "", null), kid("d", "Dev", "b. 1992", 19920000), kid("c", "Chirag", "", null), kid("b", "Bhavin", "b. 1996", 19960000)],
      },
      counts: { children: 4, grandchildren: 0 },
    };
    mockGet({ [`/people/${ME}`]: { data: withKids } });
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, {}));
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "Change order of children" }));
    const dialog = await screen.findByRole("dialog", { name: /Order of Arjun Sharma's children/ });
    const order = () => within(dialog).getAllByRole("listitem").map((li) => li.querySelector(".fw-semibold")?.textContent);
    expect(order()).toEqual(["Aditya", "Dev", "Chirag", "Bhavin"]);
    // Dev (1992) can't go below Bhavin (1996).
    expect(within(dialog).getByRole("button", { name: "Move Bhavin up" })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Move Aditya up" })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Move Chirag up" }));
    expect(order()).toEqual(["Aditya", "Chirag", "Dev", "Bhavin"]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Move Aditya down" }));
    expect(order()).toEqual(["Chirag", "Aditya", "Dev", "Bhavin"]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Save order" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(`/people/${ME}/children-order`, { childIds: ["c", "a", "d", "b"] }));
  });

  it("brothers & sisters: Change order opens the parent's children", async () => {
    const withSibs = { ...profileOfMe, family: { ...profileOfMe.family, siblings: [{ _id: "s1", name: "Kavya Sharma", initials: "KS", relationToMe: "Sister", years: "" }] } };
    const get = mockGet({ [`/people/${ME}`]: { data: withSibs }, [`/people/${DAD}`]: { data: { ...profileOfMe, person: { ...profileOfMe.person, name: "Suresh Sharma" } } } });
    render();
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "Change order of brothers & sisters" }));
    expect(await screen.findByRole("dialog", { name: /Order of Suresh Sharma's children/ })).toBeInTheDocument();
    expect(get.mock.calls.some((c) => c[0] === `/people/${DAD}`)).toBe(true);
  });

  it("viewers don't see Change order", async () => {
    mockGet({ [`/people/${ME}`]: { data: { ...profileOfMe, family: { ...profileOfMe.family, children: [profileOfMe.family.children[0], { ...profileOfMe.family.children[0], _id: "k2", name: "Kiara" }] } } } });
    render(signedInState(viewerTree));
    await screen.findByTestId("profile-name");
    expect(screen.queryByRole("button", { name: /Change order/ })).not.toBeInTheDocument();
  });

  it("Link as parent: the parent's spouse is chosen as the other parent by default; can choose none", async () => {
    const guru = { ...profileOfMe, isMe: false, relationToMe: null, person: { ...profileOfMe.person, _id: "g1", name: "Guru Ji" }, family: { parents: [], partners: [], children: [], siblings: [], friends: [] }, timeline: [], lifeEvents: [] };
    const dadProfile = {
      ...profileOfMe,
      person: { ...profileOfMe.person, _id: DAD, name: "Suresh Sharma" },
      family: { ...profileOfMe.family, partners: [{ _id: MOM, name: "Anita Sharma", status: "married" }, { _id: "ex1", name: "Rekha", status: "divorced" }] },
    };
    mockGet({ "/people/g1": { data: guru }, [`/people/${DAD}`]: { data: dadProfile }, "/people/options": { data: [{ _id: DAD, name: "Suresh Sharma", years: "" }] } });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { alsoLinked: { _id: MOM, name: "Anita Sharma" } }, { warnings: [] }));
    render(signedInState(), "g1");
    await screen.findByTestId("profile-name");
    await userEvent.click(screen.getByRole("button", { name: "Link to someone" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByLabelText("Person in this tree"));
    await userEvent.click(await within(dialog).findByRole("button", { name: /Suresh Sharma/ }));
    const select = await within(dialog).findByLabelText("Other parent");
    expect(select).toHaveValue(MOM);
    expect(within(dialog).getByRole("option", { name: "Rekha (divorced)" })).toBeInTheDocument();
    expect(within(dialog).getByText(/Anita Sharma will also be linked as Guru Ji's parent/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Link" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/relationships/parent-child", { parentId: DAD, childId: "g1", type: "biological", otherParentId: MOM }));

    post.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Link to someone" }));
    const again = screen.getByRole("dialog");
    await userEvent.click(within(again).getByLabelText("Person in this tree"));
    await userEvent.click(await within(again).findByRole("button", { name: /Suresh Sharma/ }));
    await userEvent.selectOptions(await within(again).findByLabelText("Other parent"), "");
    await userEvent.click(within(again).getByRole("button", { name: "Link" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/relationships/parent-child", { parentId: DAD, childId: "g1", type: "biological", otherParentId: null }));
  });

  it("shows a co-parent who is not linked as spouse, with 'Link as spouse'", async () => {
    mockGet({ [`/people/${ME}`]: { data: { ...profileOfMe, family: { ...profileOfMe.family, partners: [], coParents: [{ _id: "cp1", name: "Meena Parmar", sharedChildren: 1 }] } } } });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, {}, { warnings: [] }));
    render();
    const list = await screen.findByTestId("profile-coparents");
    expect(list).toHaveTextContent("parent of 1 of the children · not linked as spouse");
    await userEvent.click(within(list).getByRole("button", { name: "Link as spouse" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/relationships/partnerships", { personAId: ME, personBId: "cp1", status: "married" }));
  });
});
