import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Admins from "./Admins";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin } from "../../../../test/renderWithProviders";

const admins = [
  { _id: superAdmin._id, name: superAdmin.name, email: superAdmin.email, adminRole: "super_admin", mustChangePassword: false, lastLoginAt: new Date().toISOString() },
  { _id: "a2", name: "Neha Verma", email: "neha@example.com", adminRole: "support", mustChangePassword: false, lastLoginAt: null },
];

const renderPage = () => {
  vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: admins } });
  return renderWithProviders(<Admins />, { preloadedState: { auth: { admin: superAdmin } } });
};

describe("Admins", () => {
  it("lists admins; you cannot change your own role", async () => {
    renderPage();
    expect(await screen.findByText("Neha Verma")).toBeInTheDocument();
    expect(screen.getByText("You cannot change your own role")).toBeInTheDocument();
    expect(screen.getByLabelText("Role for Neha Verma")).toHaveValue("support");
  });

  it("adds a new admin and shows the temporary password once", async () => {
    renderPage();
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 201,
      data: { msg: "ok", data: { admin: { name: "New Admin" }, tempPassword: "Kx7m-42Pq-Ra9v", tempPasswordExpiresAt: "2026-12-22T10:00:00Z" } },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Add admin" }));
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.type(screen.getByLabelText("Name (only for a new account)"), "New Admin");
    await userEvent.click(screen.getByLabelText("Super admin"));
    await userEvent.click(screen.getByRole("button", { name: "Add admin" }));
    expect(post).toHaveBeenCalledWith("/admin/admins", { email: "new@example.com", name: "New Admin", role: "super_admin" });
    expect(await screen.findByTestId("temp-password")).toHaveTextContent("Kx7m-42Pq-Ra9v");
    expect(screen.getByText("New Admin is now an admin")).toBeInTheDocument();
  });

  it("changes a role and removes an admin after confirming", async () => {
    renderPage();
    const put = vi.spyOn(instance, "put").mockResolvedValue({ status: 200, data: { msg: "changed" } });
    const del = vi.spyOn(instance, "delete").mockResolvedValue({ status: 200, data: { msg: "removed" } });
    await userEvent.selectOptions(await screen.findByLabelText("Role for Neha Verma"), "super_admin");
    expect(put).toHaveBeenCalledWith("/admin/admins/a2/role", { role: "super_admin" });
    await userEvent.click(screen.getByRole("button", { name: "Remove Neha Verma as admin" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Remove admin" }));
    await waitFor(() => expect(del).toHaveBeenCalledWith("/admin/admins/a2"));
  });
});
