import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Signup from "./Signup";
import ResetPassword from "./ResetPassword";
import ForgotPassword from "./ForgotPassword";
import { instance } from "../../utils/apiCalls";
import { renderWithProviders } from "../../../test/renderWithProviders";

describe("Signup", () => {
  it("checks every field, then shows the 'check your email' notice", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 201, data: { msg: "ok", data: {} } });
    renderWithProviders(<Signup />);
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Your full name"), "Arjun");
    await userEvent.type(screen.getByLabelText("Email"), "arjun@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "onlyletters");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getAllByText("At least 8 characters, with a letter and a number.").length).toBeGreaterThan(1);
    expect(post).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText("Password"));
    await userEvent.type(screen.getByLabelText("Password"), "Family2026");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("status")).toHaveTextContent("arjun@example.com");
    expect(post).toHaveBeenCalledWith("/auth/register", { name: "Arjun", email: "arjun@example.com", password: "Family2026" });
  });
});

describe("ResetPassword", () => {
  it("requires matching passwords and sends the token from the link", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "changed" } });
    renderWithProviders(<ResetPassword />, {
      route: "/auth/reset-password?token=abc",
      path: "/auth/reset-password",
      extraRoutes: [{ path: "/auth/login", element: <div>Login page</div> }],
    });
    await userEvent.type(screen.getByLabelText("New password"), "Family2026");
    await userEvent.type(screen.getByLabelText("Type it again"), "Family2027");
    await userEvent.click(screen.getByRole("button", { name: "Save new password" }));
    expect(screen.getByText("Passwords do not match")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText("Type it again"));
    await userEvent.type(screen.getByLabelText("Type it again"), "Family2026");
    await userEvent.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/reset-password", { token: "abc", password: "Family2026" });
  });
});

describe("ForgotPassword", () => {
  it("shows the server's neutral message after sending", async () => {
    vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "If an account uses this email, we have sent a link." } });
    renderWithProviders(<ForgotPassword />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("If an account uses this email");
  });
});
