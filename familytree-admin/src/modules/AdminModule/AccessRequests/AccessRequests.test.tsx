import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AccessRequests from "./AccessRequests";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin, supportAdmin } from "../../../../test/renderWithProviders";

const pending = [
  { _id: "r1", name: "Arjun Sharma", email: "arjun@example.com", phone: "+919876543210", status: "pending", createdAt: new Date().toISOString() },
  { _id: "r2", name: "Priya Patel", email: "priya@example.com", phone: "+919123456789", status: "pending", createdAt: "2026-12-12T10:00:00Z" },
];
const meta = { totalPages: 1, totalRecords: 2, summary: { pending: 2, approved: 1, rejected: 0 } };

const mockList = (rows = pending, extraMeta = {}) =>
  vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: rows, meta: { ...meta, ...extraMeta } } });

const renderPage = (admin: any = superAdmin) =>
  renderWithProviders(<AccessRequests />, { route: "/access-requests", path: "/access-requests", preloadedState: { auth: { admin } } });

describe("AccessRequests", () => {
  it("lists pending requests with the pending count", async () => {
    const get = mockList();
    renderPage();
    expect(await screen.findByText("Arjun Sharma")).toBeInTheDocument();
    expect(screen.getByText("priya@example.com")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Pending · 2" })).toHaveAttribute("aria-selected", "true");
    expect(get).toHaveBeenCalledWith("/admin/access-requests", { params: { status: "pending", page: 1 } });
  });

  it("approve shows the temporary password once, then reloads the list", async () => {
    const get = mockList();
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "ok", data: { tempPassword: "Kx7m-42Pq-Ra9v", tempPasswordExpiresAt: "2026-12-22T10:00:00Z" } },
    });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Approve Arjun Sharma" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("arjun@example.com")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(post).toHaveBeenCalledWith("/admin/access-requests/r1/approve");
    expect(await screen.findByTestId("temp-password")).toHaveTextContent("Kx7m-42Pq-Ra9v");
    expect(screen.getByText("Arjun Sharma is approved")).toBeInTheDocument();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));

    await userEvent.click(screen.getByRole("button", { name: "Hide the temporary password" }));
    expect(screen.queryByTestId("temp-password")).not.toBeInTheDocument();
  });

  it("copies the temporary password", async () => {
    mockList();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "ok", data: { tempPassword: "Kx7m-42Pq-Ra9v", tempPasswordExpiresAt: "2026-12-22T10:00:00Z" } },
    });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Approve Priya Patel" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Approve" }));
    await userEvent.click(await screen.findByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("Kx7m-42Pq-Ra9v");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("reject sends the optional reason", async () => {
    mockList();
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "Request rejected.", data: {} } });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Reject Priya Patel" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/Reason/), "  Not family  ");
    await userEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(post).toHaveBeenCalledWith("/admin/access-requests/r2/reject", { reason: "Not family" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("support admins see requests but no Approve or Reject buttons", async () => {
    mockList();
    renderPage(supportAdmin);
    expect(await screen.findByText("Arjun Sharma")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Reject/ })).not.toBeInTheDocument();
  });

  it("switching tabs and searching reload with the right query", async () => {
    const get = mockList();
    renderPage();
    await screen.findByText("Arjun Sharma");
    get.mockResolvedValue({
      status: 200,
      data: {
        data: [{ ...pending[0], status: "rejected", reviewedAt: "2026-12-14T10:00:00Z", reviewedBy: { name: "Ankit" }, rejectReason: "Duplicate" }],
        meta,
      },
    });
    await userEvent.click(screen.getByRole("tab", { name: "Rejected" }));
    expect(await screen.findByText("Duplicate")).toBeInTheDocument();
    expect(screen.getByText("Ankit")).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith("/admin/access-requests", { params: { status: "rejected", page: 1 } });

    await userEvent.type(screen.getByLabelText("Search requests"), "arjun");
    await waitFor(
      () => expect(get).toHaveBeenLastCalledWith("/admin/access-requests", { params: { status: "rejected", page: 1, search: "arjun" } }),
      { timeout: 2000 },
    );
  });

  it("the switch links to password resets", async () => {
    mockList();
    renderPage();
    await screen.findByText("Arjun Sharma");
    const nav = screen.getByRole("navigation", { name: "Request type" });
    expect(within(nav).getByRole("link", { name: /Sign-up requests/ })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: /Password resets/ })).toHaveAttribute("href", "/access-requests?view=resets");
  });

  it("shows an empty state", async () => {
    mockList([], { totalPages: 0, totalRecords: 0, summary: { pending: 0, approved: 0, rejected: 0 } });
    renderPage();
    expect(await screen.findByText("No requests are waiting.")).toBeInTheDocument();
  });
});
