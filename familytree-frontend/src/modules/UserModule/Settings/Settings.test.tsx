import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SettingsBoard from "./SettingsBoard";
import { instance } from "../../../utils/apiCalls";
import { ownerTree, renderWithProviders, signedInState, viewerTree } from "../../../../test/renderWithProviders";

const renderSettings = (tab: string, tree = ownerTree) =>
  renderWithProviders(<SettingsBoard />, {
    route: `/app/settings?tab=${tab}`,
    path: "/app/settings",
    state: signedInState(tree),
    extraRoutes: [{ path: "/app", element: <div>App root</div> }, { path: "/auth/login", element: <div>Login page</div> }],
  });

describe("Settings", () => {
  it("saves my account details", async () => {
    const put = vi.spyOn(instance, "put").mockResolvedValue({ status: 200, data: { msg: "saved", data: { name: "Arjun S" } } });
    renderSettings("account");
    const name = screen.getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    await userEvent.type(name, "Arjun S");
    await userEvent.selectOptions(screen.getByLabelText("Time zone"), "Europe/London");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/users/me", { name: "Arjun S", timeZone: "Europe/London", language: "en", dateFormat: "DD MMM YYYY" }),
    );
  });

  it("deleting my account needs DELETE typed, then signs out", async () => {
    const del = vi.spyOn(instance, "delete").mockResolvedValue({ status: 200, data: { msg: "scheduled" } });
    renderSettings("account");
    await userEvent.click(screen.getByRole("button", { name: "Delete my account…" }));
    const confirm = screen.getByRole("button", { name: "Delete my account" });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Type "DELETE" to confirm'), "DELETE");
    await userEvent.click(confirm);
    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith("/users/me", { data: { confirm: "DELETE" } });
  });

  it("Owner edits tree details and can delete the tree", async () => {
    const put = vi.spyOn(instance, "put").mockResolvedValue({ status: 200, data: { msg: "updated" } });
    vi.spyOn(instance, "get").mockImplementation(async (url: string) =>
      url === "/users/me" ? { status: 200, data: { data: { user: {}, trees: [ownerTree] } } } : { status: 200, data: { data: ownerTree } },
    );
    renderSettings("tree");
    const name = screen.getByLabelText("Tree name");
    expect(name).toBeEnabled();
    await userEvent.clear(name);
    await userEvent.type(name, "ab");
    await userEvent.click(screen.getByRole("button", { name: "Save tree details" }));
    expect(screen.getByText("Tree name must be 3 to 60 characters")).toBeInTheDocument();
    await userEvent.type(name, "c family");
    await userEvent.click(screen.getByRole("button", { name: "Save tree details" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith("/trees/current", { name: "abc family", description: "Our family" }));
    expect(screen.getByRole("button", { name: "Delete tree…" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Leave tree…" })).not.toBeInTheDocument();
  });

  it("deleting the tree requires typing its exact name", async () => {
    const del = vi.spyOn(instance, "delete").mockResolvedValue({ status: 200, data: { msg: "deleted" } });
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: { user: {}, trees: [] } } });
    renderSettings("tree");
    await userEvent.click(screen.getByRole("button", { name: "Delete tree…" }));
    await userEvent.type(screen.getByLabelText('Type "Sharma Parivar" to confirm'), "Sharma Parivar");
    await userEvent.click(screen.getByRole("button", { name: "Delete tree" }));
    await waitFor(() => expect(del).toHaveBeenCalledWith("/trees/current", { data: { confirmName: "Sharma Parivar" } }));
  });

  it("Viewer sees tree details read-only and can only leave", async () => {
    renderSettings("tree", viewerTree);
    expect(screen.getByLabelText("Tree name")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save tree details" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete tree…" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave tree…" })).toBeInTheDocument();
  });

  it("lists deleted trees and restores one", async () => {
    const get = vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/trees?deleted=true") {
        return { status: 200, data: { data: [{ _id: "t1", name: "Old Tree", deletedAt: "2026-11-20T00:00:00Z", daysLeft: 17 }] } };
      }
      if (url === "/users/me") return { status: 200, data: { data: { user: {}, trees: [] } } };
      return { status: 200, data: { data: ownerTree } };
    });
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "restored" } });
    renderSettings("deleted");
    expect(await screen.findByText("Old Tree")).toBeInTheDocument();
    expect(screen.getByText("17")).toBeInTheDocument();
    get.mockImplementation(async (url: string) =>
      url === "/trees?deleted=true" ? { status: 200, data: { data: [] } } : { status: 200, data: { data: { user: {}, trees: [] } } },
    );
    await userEvent.click(screen.getByRole("button", { name: "Restore" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/trees/t1/restore"));
    expect(await screen.findByText(/No deleted trees/)).toBeInTheDocument();
  });
});
