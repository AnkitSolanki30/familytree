import { screen } from "@testing-library/react";
import { PublicOnly, RequireAdmin } from "./RouteGuards";
import { clearSession, saveSession } from "../../utils/session";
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
      extraRoutes: [{ path: "/access-requests", element: <div>Requests page</div> }],
    });
    expect(screen.getByText("Requests page")).toBeInTheDocument();
  });
});
