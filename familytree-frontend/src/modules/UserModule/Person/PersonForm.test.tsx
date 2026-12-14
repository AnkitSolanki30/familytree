import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PersonForm from "./PersonForm";
import { instance } from "../../../utils/apiCalls";
import { mockGet, ok } from "../../../../test/apiMocks";
import { ME, profileOfMe } from "../../../../test/fixtures";
import { renderWithProviders, signedInState } from "../../../../test/renderWithProviders";

const base = { "/people/suggestions": { data: { gotra: ["Bharadwaj"] } } };

const renderAdd = (route: string) =>
  renderWithProviders(<PersonForm />, {
    route,
    path: "/app/people/add",
    state: signedInState(),
    withToasts: true,
    extraRoutes: [{ path: "/app/people/:personId", element: <div>Profile page</div> }],
  });

describe("PersonForm – add", () => {
  it("requires a first name and a gender", async () => {
    mockGet(base);
    const post = vi.spyOn(instance, "post");
    renderAdd("/app/people/add");
    expect(screen.getByRole("heading", { name: "Add a person" })).toBeInTheDocument();
    expect(screen.getByText(/won't be linked to anyone yet/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("First name is required")).toBeInTheDocument();
    expect(screen.getByText("Choose a gender")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("saves an unconnected person and opens the profile", async () => {
    mockGet(base);
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => (url === "/trees/current" ? { status: 200, data: { data: {} } } : { status: 200, data: base["/people/suggestions"] }));
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "new1" }, { warnings: [] }));
    renderAdd("/app/people/add");
    await userEvent.type(screen.getByLabelText("First name"), "Guru");
    await userEvent.click(screen.getByRole("radio", { name: "Male" }));
    await userEvent.selectOptions(screen.getByLabelText("Birth date accuracy"), "about");
    await userEvent.type(screen.getByLabelText("Birth date year"), "1950");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Profile page")).toBeInTheDocument();
    const body = post.mock.calls[0][1] as any;
    expect(post.mock.calls[0][0]).toBe("/people");
    expect(body).toMatchObject({ firstName: "Guru", gender: "male", isLiving: true, birth: { date: { year: 1950, accuracy: "about" } } });
    expect(body.relativeOf).toBeUndefined();
  });

  it("shows date errors and the second date for 'between'", async () => {
    mockGet(base);
    renderAdd("/app/people/add");
    await userEvent.selectOptions(screen.getByLabelText("Birth date accuracy"), "between");
    expect(screen.getByLabelText("Birth date year (to)")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Birth date year"), "1990");
    await userEvent.type(screen.getByLabelText("First name"), "A");
    await userEvent.click(screen.getByRole("radio", { name: "Male" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/second year for "between"/)).toBeInTheDocument();
  });

  it("death fields appear only for deceased people", async () => {
    mockGet(base);
    renderAdd("/app/people/add");
    expect(screen.queryByLabelText("Death place")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Deceased" }));
    expect(screen.getByLabelText("Death place")).toBeInTheDocument();
  });
});

describe("PersonForm – add a relative", () => {
  const anchorRoutes = { ...base, [`/people/${ME}`]: { data: profileOfMe } };

  it("relation chips set gender and last name; child gets the other parent; shows warnings after save", async () => {
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/trees/current") return { status: 200, data: { data: {} } };
      return { status: 200, data: (anchorRoutes as any)[url] };
    });
    const post = vi.spyOn(instance, "post").mockResolvedValue(
      ok(201, { _id: "kid1" }, { warnings: [{ code: "parent_too_young", message: "Arjun is less than 12 years older than Kiara." }] }),
    );
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=daughter`);
    expect(await screen.findByText("Relative of Arjun Sharma")).toBeInTheDocument();
    // Gender and last name are filled by an effect right after the person loads.
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Female" })).toHaveAttribute("aria-checked", "true"),
    );
    expect(screen.getByLabelText("Last name")).toHaveValue("Sharma");
    expect(screen.getByLabelText("Other parent")).toHaveValue(profileOfMe.family.partners[0]._id);

    await userEvent.click(screen.getByRole("radio", { name: "Mother" }));
    expect(screen.queryByLabelText("Other parent")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toHaveValue("");
    await userEvent.click(screen.getByRole("radio", { name: "Daughter" }));

    await userEvent.type(screen.getByLabelText("First name"), "Kiara");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/less than 12 years older/)).toBeInTheDocument();
    expect(post.mock.calls[0][1]).toMatchObject({
      firstName: "Kiara",
      gender: "female",
      lastName: "Sharma",
      relativeOf: { personId: ME, relation: "daughter", otherParentId: profileOfMe.family.partners[0]._id, linkType: "biological" },
    });
  });

  it("'Save & add another' keeps the relative and clears the name", async () => {
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/trees/current") return { status: 200, data: { data: {} } };
      return { status: 200, data: (anchorRoutes as any)[url] };
    });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "k" }, { warnings: [] }));
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=son`);
    await screen.findByText("Relative of Arjun Sharma");
    await userEvent.type(screen.getByLabelText("First name"), "Aarav");
    await userEvent.click(screen.getByRole("button", { name: "Save & add another" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByLabelText("First name")).toHaveValue(""));
    expect(screen.getByText("Relative of Arjun Sharma")).toBeInTheDocument();
    expect(screen.queryByText("Profile page")).not.toBeInTheDocument();
    const chips = screen.getByRole("radiogroup", { name: /Arjun Sharma's/ });
    expect(within(chips).getByRole("radio", { name: "Son" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("PersonForm – edit", () => {
  it("prefills and saves changes with PUT", async () => {
    mockGet({ ...base, [`/people/${ME}`]: { data: profileOfMe } });
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, profileOfMe.person, { warnings: [] }));
    renderWithProviders(<PersonForm />, {
      route: `/app/people/${ME}/edit`,
      path: "/app/people/:personId/edit",
      state: signedInState(),
      extraRoutes: [{ path: "/app/people/:personId", element: <div>Profile page</div> }],
    });
    expect(await screen.findByLabelText("First name")).toHaveValue("Arjun");
    expect(screen.getByLabelText("Gotra")).toHaveValue("Bharadwaj");
    expect(screen.getByLabelText("Birth date year")).toHaveValue("1992");
    expect(screen.queryByRole("button", { name: "Save & add another" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Nickname / pet name"), "AJ");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Profile page")).toBeInTheDocument();
    expect(put.mock.calls[0][0]).toBe(`/people/${ME}`);
    expect(put.mock.calls[0][1]).toMatchObject({ nickname: "AJ", firstName: "Arjun" });
  });

describe("PersonForm – family friends", () => {
  it("an unconnected person can be marked as a family friend", async () => {
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => (url === "/trees/current" ? { status: 200, data: { data: {} } } : { status: 200, data: base["/people/suggestions"] }));
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "f1" }, { warnings: [] }));
    renderAdd("/app/people/add");
    await userEvent.type(screen.getByLabelText("First name"), "Pandit");
    await userEvent.click(screen.getByRole("radio", { name: "Male" }));
    await userEvent.click(screen.getByLabelText(/Family friend \(not a relative\)/));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({ firstName: "Pandit", isFamilyFriend: true });
  });

  it("'Friend' of someone: no relationship type or last name copied; explains where they appear", async () => {
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/trees/current") return { status: 200, data: { data: {} } };
      return { status: 200, data: ({ ...base, [`/people/${ME}`]: { data: profileOfMe } } as any)[url] };
    });
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "f2" }, { warnings: [] }));
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=friend`);
    expect(await screen.findByText(/added as a family friend/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Relationship type")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Family friend \(not a relative\)/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("First name"), "Mitra");
    await userEvent.click(screen.getByRole("radio", { name: "Male" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const body = post.mock.calls[0][1] as any;
    expect(body.relativeOf).toEqual({ personId: ME, relation: "friend" });
    expect(body.isFamilyFriend).toBeUndefined();
  });
});
});

describe("PersonForm – other parent list", () => {
  const withFamily = (family: any) =>
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/trees/current") return { status: 200, data: { data: {} } };
      if (url === `/people/${ME}`) return { status: 200, data: { data: { ...profileOfMe, family: { ...profileOfMe.family, ...family } } } };
      return { status: 200, data: base["/people/suggestions"] };
    });

  it("lists someone who is already a parent of their children (no spouse link) and picks them", async () => {
    withFamily({ partners: [], coParents: [{ _id: "cp1", name: "Meena Parmar", gender: "female", sharedChildren: 2 }] });
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=son`);
    const select = await screen.findByLabelText("Other parent");
    expect(select).toHaveValue("cp1");
    expect(screen.getByRole("option", { name: "Meena Parmar (parent of 2 of their children)" })).toBeInTheDocument();
    expect(screen.queryByTestId("no-spouse-hint")).not.toBeInTheDocument();
  });

  it("when nobody can be offered it says so and links to adding a spouse", async () => {
    withFamily({ partners: [], coParents: [] });
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=son`);
    const hint = await screen.findByTestId("no-spouse-hint");
    expect(hint).toHaveTextContent("Arjun Sharma has no spouse in the tree yet.");
    expect(within(hint).getByRole("link", { name: "Add a spouse first" })).toHaveAttribute("href", `/app/people/add?relativeOf=${ME}&relation=spouse`);
  });

  it("divorced partners are listed but not picked; the current spouse is", async () => {
    withFamily({
      partners: [
        { _id: "ex", name: "Rekha", gender: "female", status: "divorced" },
        { _id: "w", name: "Priya Sharma", gender: "female", status: "married" },
      ],
      coParents: [],
    });
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=daughter`);
    expect(await screen.findByLabelText("Other parent")).toHaveValue("w");
    expect(screen.getByRole("option", { name: "Rekha (divorced)" })).toBeInTheDocument();
  });
});

describe("PersonForm – Save & add another after adding a spouse", () => {
  it("the spouse just saved is offered (and picked) as the other parent; last name goes back to the father's", async () => {
    let spouseSaved = false;
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/trees/current") return { status: 200, data: { data: {} } };
      if (url === `/people/${ME}`) {
        const partners = spouseSaved ? [{ _id: "w1", name: "Meena Parmar", gender: "female", status: "married" }] : [];
        return { status: 200, data: { data: { ...profileOfMe, family: { ...profileOfMe.family, partners, coParents: [] } } } };
      }
      return { status: 200, data: base["/people/suggestions"] };
    });
    const post = vi.spyOn(instance, "post").mockImplementation(async () => {
      spouseSaved = true;
      return ok(201, { _id: "w1" }, { warnings: [] });
    });
    renderAdd(`/app/people/add?relativeOf=${ME}&relation=spouse`);
    await screen.findByText("Relative of Arjun Sharma");
    await userEvent.type(screen.getByLabelText("First name"), "Meena");
    await userEvent.type(screen.getByLabelText("Last name"), "Parmar");
    await userEvent.click(screen.getByRole("button", { name: "Save & add another" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByLabelText("First name")).toHaveValue(""));

    await userEvent.click(screen.getByRole("radio", { name: "Son" }));
    const select = await screen.findByLabelText("Other parent");
    await waitFor(() => expect(select).toHaveValue("w1"));
    expect(screen.getByRole("option", { name: "Meena Parmar" })).toBeInTheDocument();
    expect(screen.queryByTestId("no-spouse-hint")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toHaveValue("Sharma");
  });
});

describe("PersonForm – I don't remember the name", () => {
  it("ticking it disables the first name and saves without one", async () => {
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => (url === "/trees/current" ? { status: 200, data: { data: {} } } : { status: 200, data: base["/people/suggestions"] }));
    const post = vi.spyOn(instance, "post").mockResolvedValue(ok(201, { _id: "u1" }, { warnings: [] }));
    renderAdd("/app/people/add");
    await userEvent.type(screen.getByLabelText("First name"), "Ra");
    await userEvent.click(screen.getByLabelText("I don't remember the name"));
    expect(screen.getByLabelText("First name")).toBeDisabled();
    expect(screen.getByLabelText("First name")).toHaveValue("");
    await userEvent.type(screen.getByLabelText("Last name"), "Solanki");
    await userEvent.click(screen.getByRole("radio", { name: "Male" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1]).toMatchObject({ firstName: "", nameUnknown: true, lastName: "Solanki" });
    expect(screen.queryByText("First name is required")).not.toBeInTheDocument();
  });

  it("editing a person without a name: box is ticked; unticking needs a name", async () => {
    mockGet({ ...base, [`/people/${ME}`]: { data: { ...profileOfMe, person: { ...profileOfMe.person, firstName: "Unknown", nameUnknown: true } } } });
    const put = vi.spyOn(instance, "put").mockResolvedValue(ok(200, profileOfMe.person, { warnings: [] }));
    renderWithProviders(<PersonForm />, {
      route: `/app/people/${ME}/edit`,
      path: "/app/people/:personId/edit",
      state: signedInState(),
      extraRoutes: [{ path: "/app/people/:personId", element: <div>Profile page</div> }],
    });
    const box = await screen.findByLabelText("I don't remember the name");
    expect(box).toBeChecked();
    expect(screen.getByLabelText("First name")).toHaveValue("");
    await userEvent.click(box);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("First name is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("First name"), "Ravi");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0][1]).toMatchObject({ firstName: "Ravi", nameUnknown: false });
  });
});
