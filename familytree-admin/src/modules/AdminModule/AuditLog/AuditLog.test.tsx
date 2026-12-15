import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AuditLog, { describeTarget } from "./AuditLog";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin } from "../../../../test/renderWithProviders";

const rows = [
  { _id: "l1", action: "access_request.approved", actor: { _id: "a1", name: "Ankit Solanki" }, details: { email: "priya@example.com", name: "Priya Patel" }, ip: "203.0.113.9", createdAt: new Date().toISOString() },
  { _id: "l2", action: "access_request.rejected", actor: { _id: "a1", name: "Ankit Solanki" }, details: { email: "test@example.com", reason: "duplicate" }, createdAt: "2026-12-12T10:00:00Z" },
];

describe("AuditLog", () => {
  it("describes what each action was about", () => {
    expect(describeTarget(rows[1] as any)).toBe("test@example.com · reason: duplicate");
    expect(describeTarget({ action: "admin.role_changed", details: { name: "Neha", from: "support", to: "super_admin" } } as any)).toBe("Neha · Support → Super admin");
    expect(describeTarget({ action: "admin.signed_in", details: {} } as any)).toBe("—");
    expect(describeTarget({ action: "user.temp_password_issued", details: { name: "Arjun", passwordResetId: "p1" } } as any)).toBe(
      "Arjun · asked for a new password",
    );
  });

  it("lists actions and filters by action, admin and dates", async () => {
    const get = vi.spyOn(instance, "get").mockResolvedValue({
      status: 200,
      data: { data: rows, meta: { totalPages: 1, actors: [{ _id: "a1", name: "Ankit Solanki" }] } },
    });
    renderWithProviders(<AuditLog />, { preloadedState: { auth: { admin: superAdmin } } });
    expect(await screen.findByText("Priya Patel · priya@example.com")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveTextContent("Request rejected");
    // The network address the admin acted from
    expect(screen.getByText("203.0.113.9")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/admin/audit", { params: { page: 1 } });

    await userEvent.selectOptions(screen.getByLabelText("Action"), "access_request.approved");
    await userEvent.selectOptions(screen.getByLabelText("Admin"), "a1");
    await userEvent.type(screen.getByLabelText("From"), "2026-12-01");
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith("/admin/audit", { params: { action: "access_request.approved", actor: "a1", from: "2026-12-01", page: 1 } }),
    );
  });
});
