import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AppLayout from "./AppLayout";
import { instance } from "../../utils/apiCalls";
import { getSelectedTree, clearSession } from "../../utils/session";
import { ownerTree, testUser } from "../../../test/renderWithProviders";
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { makeStore } from "../../redux/store";

const secondTree = { ...ownerTree, _id: "507f1f77bcf86cd799439099", name: "Verma Family", role: "VIEWER" };

const mockApi = (trees: any[], current: any = trees[0]) =>
  vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
    if (url === "/users/me") return { status: 200, data: { data: { user: testUser, trees } } };
    if (url === "/trees/current") return { status: 200, data: { data: current } };
    throw new Error(`unexpected ${url}`);
  });

const renderApp = (route: string) => {
  const store = makeStore();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/app" element={<AppLayout />}>
            <Route path="home" element={<div>Home page</div>} />
            <Route path="onboarding" element={<div>Onboarding page</div>} />
            <Route path="settings" element={<div>Settings page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return store;
};

describe("AppLayout", () => {
  afterEach(() => clearSession());

  it("sends users without a tree to onboarding", async () => {
    mockApi([]);
    renderApp("/app/home");
    expect(await screen.findByText("Onboarding page")).toBeInTheDocument();
  });

  it("loads the session and shows the frame with the current tree", async () => {
    mockApi([ownerTree, secondTree]);
    renderApp("/app/home");
    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sharma Parivar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveClass("active");
    expect(screen.getByText("12 of 250 people")).toBeInTheDocument();
    expect(getSelectedTree()).toBe(ownerTree._id);
  });

  it("switches tree from the top bar", async () => {
    const get = mockApi([ownerTree, secondTree]);
    renderApp("/app/settings");
    await userEvent.click(await screen.findByRole("button", { name: "Sharma Parivar" }));
    expect(screen.getByText("Viewer")).toBeInTheDocument();
    get.mockImplementation(async (url: string) => {
      if (url === "/users/me") return { status: 200, data: { data: { user: testUser, trees: [ownerTree, secondTree] } } };
      return { status: 200, data: { data: secondTree } };
    });
    await userEvent.click(screen.getByText("Verma Family"));
    await waitFor(() => expect(getSelectedTree()).toBe(secondTree._id));
    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verma Family" })).toBeInTheDocument();
  });

  it("creates a new tree from the switcher", async () => {
    mockApi([ownerTree]);
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 201, data: { msg: "created", data: { _id: "new-id" } } });
    renderApp("/app/home");
    await userEvent.click(await screen.findByRole("button", { name: "Sharma Parivar" }));
    await userEvent.click(screen.getByText("+ New tree"));
    await userEvent.click(screen.getByRole("button", { name: "Create tree" }));
    expect(screen.getByText("Tree name is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Tree name"), "Verma Family");
    await userEvent.click(screen.getByRole("button", { name: "Create tree" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/trees", { name: "Verma Family", description: "" }));
  });

  it("signs out from the account menu", async () => {
    mockApi([ownerTree]);
    const store = renderApp("/app/home");
    await userEvent.click(await screen.findByRole("button", { name: "Account menu" }));
    await userEvent.click(screen.getByText("Sign out"));
    expect(store.getState().common.userProfile).toBeNull();
  });
});

describe("AppLayout onboarding", () => {
  afterEach(() => clearSession());
  const withUser = (user: any) =>
    vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/users/me") return { status: 200, data: { data: { user, trees: [ownerTree] } } };
      if (url === "/trees/current") return { status: 200, data: { data: ownerTree } };
      if (url === "/people/search") return { status: 200, data: { data: [] } };
      throw new Error(`unexpected ${url}`);
    });

  it("resumes an unfinished wizard for this tree after sign-in", async () => {
    withUser({ ...testUser, onboarding: { step: 3, completed: false, treeId: ownerTree._id } });
    renderApp("/app/home");
    expect(await screen.findByText("Onboarding page")).toBeInTheDocument();
  });

  it("finished users with a tree are sent from onboarding to Home", async () => {
    withUser({ ...testUser, onboarding: { step: 4, completed: true, treeId: ownerTree._id } });
    renderApp("/app/onboarding");
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("shows Family tree and People in the side menu", async () => {
    withUser({ ...testUser, onboarding: { step: 4, completed: true } });
    renderApp("/app/home");
    expect(await screen.findByRole("link", { name: "Family tree" })).toHaveAttribute("href", "/app/tree");
    expect(screen.getByRole("link", { name: "People" })).toHaveAttribute("href", "/app/people");
  });
});
