import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ChangePassword from "./ChangePassword";
import { instance } from "../../utils/apiCalls";
import { getCookie } from "../../utils/cookieUtils";
import { clearSession, isPasswordChangeRequired, isSignedIn, markPasswordChangeRequired, saveSession } from "../../utils/session";
import { renderWithProviders } from "../../../test/renderWithProviders";

const renderPage = () =>
  renderWithProviders(<ChangePassword />, {
    route: "/auth/change-password",
    path: "/auth/change-password",
    extraRoutes: [
      { path: "/app", element: <div>App home</div> },
      { path: "/auth/login", element: <div>Login page</div> },
    ],
  });

describe("ChangePassword", () => {
  beforeEach(() => {
    saveSession("temp-jwt", false);
    markPasswordChangeRequired(false);
  });
  afterEach(() => clearSession());

  it("checks the three fields before calling the API", async () => {
    const post = vi.spyOn(instance, "post");
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByText("Current password is required")).toBeInTheDocument();
    expect(screen.getByText("New password is required")).toBeInTheDocument();
    expect(screen.getByText("Please type the new password again")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Current password"), "Kx7m-42Pq-Ra9v");
    await userEvent.type(screen.getByLabelText("New password"), "Kx7m-42Pq-Ra9v");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Other2026");
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(screen.getByText("The new password must be different from the current one")).toBeInTheDocument();
    expect(screen.getByText("The new passwords do not match")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("saves the new password, keeps the new session and opens the app", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "Your password has been changed.", data: { token: "new-jwt", user: { mustChangePassword: false } } },
    });
    renderPage();
    await userEvent.type(screen.getByLabelText("Current password"), "Kx7m-42Pq-Ra9v");
    await userEvent.type(screen.getByLabelText("New password"), "Family2026");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Family2026");
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("App home")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/change-password", {
      currentPassword: "Kx7m-42Pq-Ra9v",
      newPassword: "Family2026",
      confirmPassword: "Family2026",
      keepSignedIn: false,
    });
    expect(getCookie("ACCESS_TOKEN")).toBe("new-jwt");
    expect(isPasswordChangeRequired()).toBe(false);
  });

  it("Sign out leaves without changing anything", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(isSignedIn()).toBe(false);
  });
});
