import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Login from "./Login";
import { instance } from "../../utils/apiCalls";
import { clearSession, isPasswordChangeRequired, isSignedIn, passwordChangeKeepsSignedIn } from "../../utils/session";
import { renderWithProviders } from "../../../test/renderWithProviders";

const renderLogin = () =>
  renderWithProviders(<Login />, {
    route: "/auth/login",
    path: "/auth/login",
    extraRoutes: [
      { path: "/app", element: <div>App home</div> },
      { path: "/auth/change-password", element: <div>Choose password page</div> },
      { path: "/auth/signup", element: <div>Request login page</div> },
    ],
  });

describe("Login", () => {
  afterEach(() => clearSession());

  it("shows only email and password (no mobile code tabs)", () => {
    renderLogin();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
  });

  it("validates, and an unverified email offers a new link", async () => {
    const post = vi.spyOn(instance, "post").mockRejectedValueOnce({ response: { status: 406 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Email"), "arjun@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Family2026");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/not verified yet/)).toBeInTheDocument();
    post.mockResolvedValueOnce({ status: 200, data: { msg: "sent" } });
    await userEvent.click(screen.getByRole("button", { name: "Send a new verification link" }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith("/auth/resend-verification", { email: "arjun@example.com" }));
  });

  it("signs in and respects 'keep me signed in'", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "Signed in.", data: { token: "jwt", user: { mustChangePassword: false } } },
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "arjun@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Family2026");
    await userEvent.click(screen.getByLabelText("Keep me signed in"));
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("App home")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/login", { email: "arjun@example.com", password: "Family2026", keepSignedIn: false });
    expect(isSignedIn()).toBe(true);
    expect(isPasswordChangeRequired()).toBe(false);
  });

  it("a temporary password goes straight to 'Choose your password'", async () => {
    vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "Signed in.", data: { token: "jwt", user: { mustChangePassword: true } } },
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "priya@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Kx7m-42Pq-Ra9v");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Choose password page")).toBeInTheDocument();
    expect(isPasswordChangeRequired()).toBe(true);
    expect(passwordChangeKeepsSignedIn()).toBe(true);
  });

  it("links to Request login", async () => {
    renderLogin();
    await userEvent.click(screen.getByRole("link", { name: "Request login" }));
    expect(await screen.findByText("Request login page")).toBeInTheDocument();
  });
});
