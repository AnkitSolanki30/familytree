import { screen } from "@testing-library/react";
import { PublicOnly, RequireAdmin, RequireSuperAdmin } from "./RouteGuards";
import { clearSession, markPasswordChangeRequired, saveSession } from "../../utils/session";
import { renderWithProviders } from "../../../test/renderWithProviders";

describe("admin route guards", () => {
  afterEach(() => clearSession());

  it("RequireAdmin sends signed-out visitors to sign in", () => {
    renderWithProviders(<RequireAdmin><div>Console</div></RequireAdmin>, {
      route: "/access-requests",
      path: "/access-requests",
      extraRoutes: [{ path: "/login", element: <div>Login page</div> }],
    });
    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("PublicOnly sends signed-in admins into the console", () => {
    saveSession("token", false);
    renderWithProviders(<PublicOnly><div>Login form</div></PublicOnly>, {
      route: "/login",
      path: "/login",
      extraRoutes: [{ path: "/dashboard", element: <div>Dashboard page</div> }],
    });
    expect(screen.getByText("Dashboard page")).toBeInTheDocument();
  });

  it("a temporary password keeps a new admin on 'Choose your password'", () => {
    saveSession("token", false);
    markPasswordChangeRequired(false);
    renderWithProviders(<RequireAdmin><div>Console</div></RequireAdmin>, {
      route: "/users",
      path: "/users",
      extraRoutes: [{ path: "/change-password", element: <div>Choose password page</div> }],
    });
    expect(screen.getByText("Choose password page")).toBeInTheDocument();
  });

  it("support admins are sent away from super-admin pages", () => {
    renderWithProviders(<RequireSuperAdmin role="support"><div>Admins page</div></RequireSuperAdmin>, {
      route: "/admins",
      path: "/admins",
      extraRoutes: [{ path: "/dashboard", element: <div>Dashboard page</div> }],
    });
    expect(screen.getByText("Dashboard page")).toBeInTheDocument();
  });
});
