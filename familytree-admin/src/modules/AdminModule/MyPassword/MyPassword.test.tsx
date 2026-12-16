import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MyPassword from "./MyPassword";
import { instance } from "../../../utils/apiCalls";
import { getCookie } from "../../../utils/cookieUtils";
import { clearSession, saveSession, sessionKeepsSignedIn } from "../../../utils/session";
import { renderWithProviders, superAdmin } from "../../../../test/renderWithProviders";

/** A fake token whose lifetime says whether "keep me signed in" was ticked. */
const fakeToken = (days: number) => {
  const iat = Math.floor(Date.now() / 1000);
  const body = btoa(JSON.stringify({ sub: "a", iat, exp: iat + days * 86400 })).replace(/=+$/, "");
  return `x.${body}.y`;
};

const renderPage = () =>
  renderWithProviders(<MyPassword />, {
    route: "/account/password",
    path: "/account/password",
    preloadedState: { auth: { admin: superAdmin } },
  });

describe("Admin Change password page", () => {
  afterEach(() => clearSession());

  it("checks the fields, then changes it and keeps the 30-day session with the new token", async () => {
    saveSession(fakeToken(30), true);
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "changed", data: { token: "new-jwt" } } });
    renderPage();
    expect(screen.getByRole("heading", { name: "Change password" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByText("Current password is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Current password"), "Admin2026");
    await userEvent.type(screen.getByLabelText("New password"), "Admin2027");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Admin2027");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(getCookie("ADMIN_ACCESS_TOKEN")).toBe("new-jwt"));
    expect(post).toHaveBeenCalledWith(expect.stringContaining("change-password"), {
      currentPassword: "Admin2026",
      newPassword: "Admin2027",
      confirmPassword: "Admin2027",
      keepSignedIn: true,
    });
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("a wrong current password keeps the fields", async () => {
    saveSession(fakeToken(1), false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const post = vi.spyOn(instance, "post").mockRejectedValue({ response: { status: 400 } });
    renderPage();
    await userEvent.type(screen.getByLabelText("Current password"), "Wrong2026");
    await userEvent.type(screen.getByLabelText("New password"), "Admin2027");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Admin2027");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ keepSignedIn: false })));
    await waitFor(() => expect(screen.getByRole("button", { name: "Change password" })).toBeEnabled());
    expect(screen.getByLabelText("Current password")).toHaveValue("Wrong2026");
  });

  it("tells a 30-day session from a 1-day one, and copes with no token", () => {
    saveSession(fakeToken(30), true);
    expect(sessionKeepsSignedIn()).toBe(true);
    saveSession(fakeToken(1), false);
    expect(sessionKeepsSignedIn()).toBe(false);
    clearSession();
    expect(sessionKeepsSignedIn()).toBe(false);
  });
});
