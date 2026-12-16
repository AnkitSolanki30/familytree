import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SettingsBoard from "./SettingsBoard";
import { instance } from "../../../utils/apiCalls";
import { ownerTree, renderWithProviders, signedInState, testUser, viewerTree } from "../../../../test/renderWithProviders";
import { getCookie, setCookie } from "../../../utils/cookieUtils";
import { ACCESS_TOKEN } from "../../../constants/Strings";

/** A fake token whose lifetime says whether "keep me signed in" was ticked. */
const fakeToken = (days: number) => {
  const iat = Math.floor(Date.now() / 1000);
  const body = btoa(JSON.stringify({ sub: "u", iat, exp: iat + days * 86400 })).replace(/=+$/, "");
  return `x.${body}.y`;
};

const renderAccount = (authProviders: string[]) =>
  renderWithProviders(<SettingsBoard />, {
    route: "/app/settings?tab=account",
    path: "/app/settings",
    state: { common: { ...signedInState(ownerTree).common, userProfile: { ...testUser, authProviders } } },
  });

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

  describe("change password", () => {
    it("checks the fields, then changes it and keeps this device signed in with the new session", async () => {
      setCookie(ACCESS_TOKEN, fakeToken(30));
      const post = vi.spyOn(instance, "post").mockResolvedValue({
        status: 200,
        data: { msg: "Your password has been changed.", data: { token: "new-token", user: {} } },
      });
      renderAccount(["email"]);
      const button = screen.getByRole("button", { name: "Change password" });
      await userEvent.click(button);
      expect(screen.getByText("Current password is required")).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();

      await userEvent.type(screen.getByLabelText("Current password"), "Family2026");
      await userEvent.type(screen.getByLabelText("New password"), "NewFamily2027");
      await userEvent.type(screen.getByLabelText("Confirm new password"), "NewFamily2028");
      await userEvent.click(button);
      expect(screen.getByText("The new passwords do not match")).toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();

      await userEvent.clear(screen.getByLabelText("Confirm new password"));
      await userEvent.type(screen.getByLabelText("Confirm new password"), "NewFamily2027");
      await userEvent.click(button);
      await waitFor(() =>
        expect(post).toHaveBeenCalledWith("/auth/change-password", {
          currentPassword: "Family2026",
          newPassword: "NewFamily2027",
          confirmPassword: "NewFamily2027",
          keepSignedIn: true,
        }),
      );
      await waitFor(() => expect(getCookie(ACCESS_TOKEN)).toBe("new-token"));
      expect(screen.getByLabelText("Current password")).toHaveValue("");
    });

    it("a 1-day session stays a 1-day session; a wrong current password keeps the fields", async () => {
      setCookie(ACCESS_TOKEN, fakeToken(1));
      vi.spyOn(console, "error").mockImplementation(() => {});
      const post = vi
        .spyOn(instance, "post")
        .mockRejectedValue({ response: { status: 400, data: { message: "Your current password is not right." } } });
      renderAccount(["email", "google"]);
      await userEvent.type(screen.getByLabelText("Current password"), "Wrong2026");
      await userEvent.type(screen.getByLabelText("New password"), "NewFamily2027");
      await userEvent.type(screen.getByLabelText("Confirm new password"), "NewFamily2027");
      await userEvent.click(screen.getByRole("button", { name: "Change password" }));
      await waitFor(() => expect(post).toHaveBeenCalledWith("/auth/change-password", expect.objectContaining({ keepSignedIn: false })));
      await waitFor(() => expect(screen.getByRole("button", { name: "Change password" })).toBeEnabled());
      expect(screen.getByLabelText("Current password")).toHaveValue("Wrong2026");
    });

    it("an account without a password sees how to add one instead of the form", () => {
      renderAccount(["google"]);
      expect(screen.queryByLabelText("Current password")).not.toBeInTheDocument();
      expect(screen.getByText(/Your account has no password yet/)).toBeInTheDocument();
    });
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
