import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Signup from "./Signup";
import ResetPassword from "./ResetPassword";
import ForgotPassword from "./ForgotPassword";
import { instance } from "../../utils/apiCalls";
import { renderWithProviders } from "../../../test/renderWithProviders";

describe("Signup (request login)", () => {
  it("asks for name, email and mobile; no password", () => {
    renderWithProviders(<Signup />);
    expect(screen.getByRole("heading", { name: "Request login" })).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile number")).toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it("checks every field, then sends the request and shows 'Request sent'", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 201, data: { msg: "ok", data: {} } });
    renderWithProviders(<Signup />);
    await userEvent.click(screen.getByRole("button", { name: "Request login" }));
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Mobile number is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Full name"), "Priya Patel");
    await userEvent.type(screen.getByLabelText("Email"), "Priya@Example.com");
    await userEvent.type(screen.getByLabelText("Mobile number"), "12345");
    await userEvent.click(screen.getByRole("button", { name: "Request login" }));
    expect(screen.getByText("Enter a valid mobile number")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByLabelText("Mobile number"));
    await userEvent.type(screen.getByLabelText("Mobile number"), "91234 56789");
    await userEvent.click(screen.getByRole("button", { name: "Request login" }));
    expect(await screen.findByRole("heading", { name: "Request sent" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("priya@example.com");
    expect(post).toHaveBeenCalledWith("/auth/access-request", {
      name: "Priya Patel",
      email: "Priya@Example.com",
      phone: "9123456789",
      countryCode: "+91",
    });
  });

  it("stays on the form when the request is refused", async () => {
    vi.spyOn(instance, "post").mockRejectedValue({ response: { status: 409 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderWithProviders(<Signup />);
    await userEvent.type(screen.getByLabelText("Full name"), "Priya Patel");
    await userEvent.type(screen.getByLabelText("Email"), "priya@example.com");
    await userEvent.type(screen.getByLabelText("Mobile number"), "9123456789");
    await userEvent.click(screen.getByRole("button", { name: "Request login" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Request login" })).toBeEnabled());
    expect(screen.queryByRole("heading", { name: "Request sent" })).not.toBeInTheDocument();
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
  it("asks the admin for a new password and shows the neutral answer", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({
      status: 200,
      data: { msg: "If an account uses this email, our admin will set a temporary password and share it with you." },
    });
    renderWithProviders(<ForgotPassword />);
    expect(screen.getByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), " a@b.co ");
    await userEvent.click(screen.getByRole("button", { name: "Ask for a new password" }));
    expect(post).toHaveBeenCalledWith("/auth/password-help", { email: "a@b.co" });
    expect(await screen.findByRole("status")).toHaveTextContent("our admin will set a temporary password");
    expect(screen.queryByRole("button", { name: "Ask for a new password" })).not.toBeInTheDocument();
  });

  it("checks the email before sending", async () => {
    const post = vi.spyOn(instance, "post");
    renderWithProviders(<ForgotPassword />);
    await userEvent.click(screen.getByRole("button", { name: "Ask for a new password" }));
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("stays on the form when the device must wait (the message comes from the server)", async () => {
    vi.spyOn(instance, "post").mockRejectedValue({ response: { status: 429 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderWithProviders(<ForgotPassword />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.click(screen.getByRole("button", { name: "Ask for a new password" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Ask for a new password" })).toBeEnabled());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
