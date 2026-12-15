import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ChangePassword from "./ChangePassword";
import { instance } from "../../utils/apiCalls";
import { getCookie } from "../../utils/cookieUtils";
import { clearSession, isPasswordChangeRequired, markPasswordChangeRequired, saveSession } from "../../utils/session";
import { renderWithProviders } from "../../../test/renderWithProviders";

describe("Admin ChangePassword", () => {
  beforeEach(() => {
    saveSession("temp-jwt", false);
    markPasswordChangeRequired(false);
  });
  afterEach(() => clearSession());

  it("checks the fields, then saves the new session and opens the dashboard", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "changed", data: { token: "new-jwt" } } });
    renderWithProviders(<ChangePassword />, {
      route: "/change-password",
      path: "/change-password",
      extraRoutes: [{ path: "/dashboard", element: <div>Dashboard page</div> }],
    });
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByText("Current password is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Current password"), "Kx7m-42Pq-Ra9v");
    await userEvent.type(screen.getByLabelText("New password"), "Admin2027");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Admin2027");
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("Dashboard page")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/change-password", { currentPassword: "Kx7m-42Pq-Ra9v", newPassword: "Admin2027", confirmPassword: "Admin2027", keepSignedIn: false });
    expect(getCookie("ADMIN_ACCESS_TOKEN")).toBe("new-jwt");
    expect(isPasswordChangeRequired()).toBe(false);
  });
});
