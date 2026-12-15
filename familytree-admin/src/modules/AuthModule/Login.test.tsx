import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Login from "./Login";
import { instance } from "../../utils/apiCalls";
import { getCookie } from "../../utils/cookieUtils";
import { clearSession, isSignedIn } from "../../utils/session";
import { renderWithProviders, superAdmin } from "../../../test/renderWithProviders";

const renderLogin = () =>
  renderWithProviders(<Login />, {
    route: "/login",
    path: "/login",
    extraRoutes: [
      { path: "/dashboard", element: <div>Dashboard page</div> },
      { path: "/change-password", element: <div>Choose password page</div> },
    ],
  });

describe("Admin Login", () => {
  afterEach(() => clearSession());

  it("validates before calling the API", async () => {
    const post = vi.spyOn(instance, "post");
    renderLogin();
    expect(screen.getByRole("heading", { name: "Admin sign in" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("signs in through the admin endpoint, keeps the admin in the store and opens the dashboard", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "Signed in", data: { token: "admin-jwt", user: superAdmin } },
    });
    const { store } = renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "owner@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Owner2026");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Dashboard page")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/admin/auth/login", { email: "owner@example.com", password: "Owner2026", keepSignedIn: false });
    expect(getCookie("ADMIN_ACCESS_TOKEN")).toBe("admin-jwt");
    expect(getCookie("ACCESS_TOKEN")).toBe("");
    expect((store.getState() as any).auth.admin.email).toBe("owner@example.com");
  });

  it("a new admin with a temporary password chooses a password first", async () => {
    vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "Signed in", data: { token: "admin-jwt", user: { ...superAdmin, mustChangePassword: true } } },
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Kx7m-42Pq-Ra9v");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Choose password page")).toBeInTheDocument();
    expect(getCookie("ADMIN_PASSWORD_CHANGE")).toBe("session");
  });

  it("stays on the page when sign-in is refused", async () => {
    vi.spyOn(instance, "post").mockRejectedValue({ response: { status: 401 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderLogin();
    await userEvent.type(screen.getByLabelText("Email"), "family@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Family2026");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeEnabled();
    expect(isSignedIn()).toBe(false);
  });
});
