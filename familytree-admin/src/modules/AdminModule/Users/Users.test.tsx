import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Users, { userStatus } from "./Users";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin, supportAdmin } from "../../../../test/renderWithProviders";

const base = { phone: null, authProviders: ["email"], userType: "USER", adminRole: null, mustChangePassword: false, tempPasswordExpiresAt: null, lastLoginAt: null, createdAt: "2026-12-03T10:00:00Z", treesCount: 1 };
const rows = [
  { ...base, _id: "u1", name: "Arjun Sharma", email: "arjun@example.com", status: "active", lastLoginAt: new Date().toISOString() },
  { ...base, _id: "u2", name: "Kavya Singh", email: "kavya@example.com", status: "blocked" },
  { ...base, _id: "u3", name: "Rohan Mehta", email: null, phone: "+919876543210", authProviders: ["phone"], status: "active" },
  { ...base, _id: superAdmin._id, name: superAdmin.name, email: superAdmin.email, status: "active", userType: "ADMIN", adminRole: "super_admin" },
];

const mockGet = () =>
  vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
    if (url === "/admin/users") return { status: 200, data: { data: rows, meta: { totalPages: 1 } } };
    return {
      status: 200,
      data: { data: { name: "Arjun Sharma", createdAt: "2026-12-03T10:00:00Z", approvedBy: { name: "Ankit" }, trees: [{ _id: "t1", name: "Sharma Parivar", role: "OWNER" }], language: "en", timeZone: "Asia/Kolkata", sessionsValidAfter: null, mustChangePassword: false } },
    };
  });

const renderPage = (admin: any = superAdmin, route = "/users") =>
  renderWithProviders(<Users />, { route, path: "/users", preloadedState: { auth: { admin } } });

describe("Users", () => {
  it("works out the status shown in the list", () => {
    expect(userStatus({ status: "blocked", mustChangePassword: false, tempPasswordExpiresAt: null }).text).toBe("Blocked");
    expect(userStatus({ status: "active", mustChangePassword: true, tempPasswordExpiresAt: "2000-01-01" }).text).toBe("Temporary password expired");
    expect(userStatus({ status: "active", mustChangePassword: true, tempPasswordExpiresAt: "2999-01-01" }).text).toBe("Must change password");
    expect(userStatus({ status: "active", mustChangePassword: false, tempPasswordExpiresAt: null }).text).toBe("Active");
  });

  it("lists users with the right actions; admins and yourself have none", async () => {
    mockGet();
    renderPage();
    expect(await screen.findByText("Arjun Sharma")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Block Arjun Sharma" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unblock Kavya Singh" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign Kavya Singh out everywhere" })).not.toBeInTheDocument();
    // No email → no temporary password
    expect(screen.queryByRole("button", { name: "New temporary password for Rohan Mehta" })).not.toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
  });

  it("support admins can sign people out, but not set temporary passwords or block", async () => {
    mockGet();
    renderPage(supportAdmin);
    expect(await screen.findByRole("button", { name: "Sign Arjun Sharma out everywhere" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /New temporary password/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Block Arjun Sharma" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Unblock Kavya Singh" })).not.toBeInTheDocument();
  });

  it("opens the filter from the address and shows a person's details", async () => {
    const get = mockGet();
    renderPage(superAdmin, "/users?filter=blocked");
    await screen.findByText("Arjun Sharma");
    expect(get).toHaveBeenCalledWith("/admin/users", { params: { filter: "blocked", page: 1 } });
    expect(screen.getByRole("tab", { name: "Blocked" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("button", { name: "Show details for Arjun Sharma" }));
    const panel = await screen.findByRole("region", { name: "User details" });
    expect(await within(panel).findByText(/approved by Ankit/)).toBeInTheDocument();
    expect(within(panel).getByText("Sharma Parivar (Owner)")).toBeInTheDocument();
  });

  it("a new temporary password is shown once after confirming", async () => {
    mockGet();
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "ok", data: { tempPassword: "Kx7m-42Pq-Ra9v", tempPasswordExpiresAt: "2026-12-22T10:00:00Z" } } });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "New temporary password for Arjun Sharma" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Create temporary password" }));
    expect(post).toHaveBeenCalledWith("/admin/users/u1/temp-password");
    expect(await screen.findByTestId("temp-password")).toHaveTextContent("Kx7m-42Pq-Ra9v");
  });

  it("block asks first, then calls the API and reloads", async () => {
    const get = mockGet();
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "Arjun Sharma is blocked.", data: {} } });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Block Arjun Sharma" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("signed out at once");
    await userEvent.click(within(dialog).getByRole("button", { name: "Block" }));
    expect(post).toHaveBeenCalledWith("/admin/users/u1/block");
    await waitFor(() => expect(get.mock.calls.filter(([url]) => url === "/admin/users")).toHaveLength(2));
  });
});
