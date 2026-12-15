import { screen } from "@testing-library/react";
import { PublicOnly, RequireAuth, RequirePasswordChange } from "./RouteGuards";
import { clearSession, markPasswordChangeRequired, saveSession } from "../../utils/session";
import { renderWithProviders } from "../../../test/renderWithProviders";

describe("route guards", () => {
  afterEach(() => clearSession());

  it("RequireAuth sends signed-out users to sign in", () => {
    renderWithProviders(<RequireAuth><div>Secret</div></RequireAuth>, {
      route: "/app/home",
      path: "/app/home",
      extraRoutes: [{ path: "/auth/login", element: <div>Login page</div> }],
    });
    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("PublicOnly sends signed-in users into the app", () => {
    saveSession("token", false);
    renderWithProviders(<PublicOnly><div>Login form</div></PublicOnly>, {
      route: "/auth/login",
      path: "/auth/login",
      extraRoutes: [{ path: "/app/home", element: <div>Home page</div> }],
    });
    expect(screen.getByText("Home page")).toBeInTheDocument();
  });

  it("a temporary password keeps the user on 'Choose your password'", () => {
    saveSession("token", false);
    markPasswordChangeRequired(false);
    renderWithProviders(<RequireAuth><div>Secret</div></RequireAuth>, {
      route: "/app/home",
      path: "/app/home",
      extraRoutes: [{ path: "/auth/change-password", element: <div>Choose password page</div> }],
    });
    expect(screen.getByText("Choose password page")).toBeInTheDocument();
  });

  it("the change-password page is only for users who still need it", () => {
    saveSession("token", false);
    renderWithProviders(<RequirePasswordChange><div>Change form</div></RequirePasswordChange>, {
      route: "/auth/change-password",
      path: "/auth/change-password",
      extraRoutes: [{ path: "/app/home", element: <div>Home page</div> }],
    });
    expect(screen.getByText("Home page")).toBeInTheDocument();
  });
});
