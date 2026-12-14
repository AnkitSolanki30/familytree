import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CreateFirstTree from "./CreateFirstTree";
import { instance } from "../../../utils/apiCalls";
import { ownerTree, renderWithProviders, testUser } from "../../../../test/renderWithProviders";

const mockApi = () => {
  const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 201, data: { msg: "created", data: { _id: ownerTree._id } } });
  const put = vi.spyOn(instance, "put").mockResolvedValue({ status: 200, data: { data: testUser } });
  vi.spyOn(instance, "get").mockImplementation(async (url: string) =>
    url === "/users/me" ? { status: 200, data: { data: { user: testUser, trees: [ownerTree] } } } : { status: 200, data: { data: ownerTree } },
  );
  return { post, put };
};

const render = (user: any) =>
  renderWithProviders(<CreateFirstTree />, {
    route: "/app/onboarding",
    path: "/app/onboarding",
    state: { common: { userProfile: user, trees: [], currentTree: null, permissions: [], searchText: "" } },
    extraRoutes: [{ path: "/app/home", element: <div>Home page</div> }],
  });

describe("CreateFirstTree", () => {
  it("suggests '<last name> Parivar', creates the tree and saves onboarding step 1 (wizard continues)", async () => {
    const { post, put } = mockApi();
    const { store } = render(testUser);
    expect(screen.getByLabelText("Family tree name")).toHaveValue("Sharma Parivar");
    expect(screen.getByRole("heading")).toHaveTextContent("Welcome, Arjun!");
    await userEvent.click(screen.getByRole("button", { name: "Create my family tree" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/trees", { name: "Sharma Parivar" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith("/users/me/onboarding", { treeId: ownerTree._id, step: 1 }));
    await waitFor(() => expect(store.getState().common.currentTree?._id).toBe(ownerTree._id));
    expect(screen.queryByText("Home page")).not.toBeInTheDocument();
  });

  it("someone who finished onboarding before goes straight to Home", async () => {
    mockApi();
    render({ ...testUser, onboarding: { step: 4, completed: true } });
    await userEvent.click(screen.getByRole("button", { name: "Create my family tree" }));
    expect(await screen.findByText("Home page")).toBeInTheDocument();
  });

  it("validates the name", async () => {
    const { post } = mockApi();
    render(testUser);
    await userEvent.clear(screen.getByLabelText("Family tree name"));
    await userEvent.click(screen.getByRole("button", { name: "Create my family tree" }));
    expect(await screen.findByText("Tree name is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});
