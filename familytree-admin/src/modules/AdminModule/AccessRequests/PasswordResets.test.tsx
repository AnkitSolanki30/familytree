import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AccessRequests from "./AccessRequests";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin, supportAdmin } from "../../../../test/renderWithProviders";

const waiting = [
  {
    _id: "p1",
    email: "arjun@example.com",
    status: "pending",
    createdAt: new Date().toISOString(),
    user: { _id: "u1", name: "Arjun Sharma", email: "arjun@example.com", phone: "+919876543210", status: "active" },
  },
];
const meta = { totalPages: 1, totalRecords: 1, summary: { pending: 1, done: 4, dismissed: 0 } };

const mockList = (rows: any[] = waiting, extraMeta = {}) =>
  vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: rows, meta: { ...meta, ...extraMeta } } });

const renderPage = (admin: any = superAdmin) =>
  renderWithProviders(<AccessRequests />, {
    route: "/access-requests?view=resets",
    path: "/access-requests",
    preloadedState: { auth: { admin }, ui: { pendingRequests: 2, pendingResets: null } },
  });

describe("Password resets", () => {
  it("opens from ?view=resets, lists who is waiting, and shows both counts on the switch", async () => {
    const get = mockList();
    renderPage();
    expect(await screen.findByText("Arjun Sharma")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/admin/password-resets", { params: { status: "pending", page: 1 } });
    const nav = screen.getByRole("navigation", { name: "Request type" });
    expect(within(nav).getByRole("link", { name: /Password resets/ })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: /Sign-up requests/ })).toHaveAttribute("href", "/access-requests");
    expect(within(nav).getByLabelText("2 waiting")).toBeInTheDocument();
    expect(await within(nav).findByLabelText("1 waiting")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Waiting · 1" })).toHaveAttribute("aria-selected", "true");
  });

  it("set temporary password shows it once, then reloads the list", async () => {
    const get = mockList();
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "ok", data: { tempPassword: "Kx7m-42Pq-Ra9v", tempPasswordExpiresAt: "2026-12-22T10:00:00Z" } },
    });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Set a temporary password for Arjun Sharma" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("arjun@example.com")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Set temporary password" }));
    expect(post).toHaveBeenCalledWith("/admin/password-resets/p1/temp-password");
    expect(await screen.findByTestId("temp-password")).toHaveTextContent("Kx7m-42Pq-Ra9v");
    expect(screen.getByText("New temporary password for Arjun Sharma")).toBeInTheDocument();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it("dismiss asks first, then reloads", async () => {
    const get = mockList();
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "Password reset request dismissed.", data: {} } });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Dismiss the request from Arjun Sharma" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Dismiss" }));
    expect(post).toHaveBeenCalledWith("/admin/password-resets/p1/dismiss");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it("an error (already handled) closes the dialog and shows the current list", async () => {
    const get = mockList();
    vi.spyOn(instance, "post").mockRejectedValue({ response: { status: 409 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Set a temporary password for Arjun Sharma" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Set temporary password" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.queryByTestId("temp-password")).not.toBeInTheDocument();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it("support admins see the queue but no buttons", async () => {
    mockList();
    renderPage(supportAdmin);
    expect(await screen.findByText("Arjun Sharma")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Set a temporary password/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Dismiss/ })).not.toBeInTheDocument();
    expect(screen.getByText("Only super admins can set temporary passwords.")).toBeInTheDocument();
  });

  it("done tab shows who handled it; search reloads", async () => {
    const get = mockList();
    renderPage();
    await screen.findByText("Arjun Sharma");
    get.mockResolvedValue({
      status: 200,
      data: { data: [{ ...waiting[0], status: "done", handledAt: "2026-12-14T10:00:00Z", handledBy: { _id: "a", name: "Ankit", email: "a@x.com" } }], meta },
    });
    await userEvent.click(screen.getByRole("tab", { name: "Done" }));
    expect(await screen.findByText("Ankit")).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith("/admin/password-resets", { params: { status: "done", page: 1 } });
    await userEvent.type(screen.getByLabelText("Search password resets"), "arjun");
    await waitFor(
      () => expect(get).toHaveBeenLastCalledWith("/admin/password-resets", { params: { status: "done", page: 1, search: "arjun" } }),
      { timeout: 2000 },
    );
  });

  it("shows an empty state", async () => {
    mockList([], { totalPages: 0, totalRecords: 0, summary: { pending: 0, done: 0, dismissed: 0 } });
    renderPage();
    expect(await screen.findByText("Nobody is waiting for a new password.")).toBeInTheDocument();
  });
});
