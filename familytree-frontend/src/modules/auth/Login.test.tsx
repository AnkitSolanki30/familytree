import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Login from "./Login";
import { instance } from "../../utils/apiCalls";
import { isSignedIn, clearSession } from "../../utils/session";
import { renderWithProviders } from "../../../test/renderWithProviders";

const AppHome = () => <div>App home</div>;

const renderLogin = (route = "/auth/login") =>
  renderWithProviders(<Login />, { route, path: "/auth/login", extraRoutes: [{ path: "/app", element: <AppHome /> }] });

describe("Login", () => {
  afterEach(() => clearSession());

  it("validates the mobile number before calling the API", async () => {
    const post = vi.spyOn(instance, "post");
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(screen.getByText("Mobile number is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Mobile number"), "12345");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(screen.getByText("Enter a valid mobile number")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("existing user: phone → code → signed in", async () => {
    const post = vi.spyOn(instance, "post").mockImplementation(async (url: string) => {
      if (url === "/auth/otp/request") return { status: 200, data: { msg: "sent", data: { resendIn: 30 } } };
      return { status: 200, data: { msg: "Signed in.", data: { token: "jwt-token", isNewUser: false } } };
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText("Mobile number"), "98765 43210");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(post).toHaveBeenCalledWith("/auth/otp/request", { phone: "9876543210", countryCode: "+91" });
    expect(await screen.findByText(/You can ask for a new code in 30 s/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Verify and continue" }));
    expect(screen.getByText("Enter the 6-digit code")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("6-digit code"), "12a3456");
    expect(screen.getByLabelText("6-digit code")).toHaveValue("123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify and continue" }));
    expect(await screen.findByText("App home")).toBeInTheDocument();
    expect(isSignedIn()).toBe(true);
    expect(post).toHaveBeenLastCalledWith("/auth/otp/verify", expect.objectContaining({ otp: "123456", keepSignedIn: true }));
  });

  it("new user is asked for a name, then the account is created", async () => {
    const post = vi.spyOn(instance, "post").mockImplementation(async (url: string, body: any) => {
      if (url === "/auth/otp/request") return { status: 200, data: { msg: "sent", data: { resendIn: 30 } } };
      if (!body.name) return { status: 200, data: { msg: "Welcome", data: { needsName: true } } };
      return { status: 200, data: { msg: "ready", data: { token: "jwt", isNewUser: true } } };
    });
    renderLogin();
    await userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    await userEvent.click(screen.getByRole("button", { name: "Send code" }));
    await userEvent.type(await screen.findByLabelText("6-digit code"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Verify and continue" }));
    expect(await screen.findByLabelText("Your full name")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Your full name"), "Arjun Sharma");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("App home")).toBeInTheDocument();
    expect(post).toHaveBeenLastCalledWith("/auth/otp/verify", expect.objectContaining({ name: "Arjun Sharma" }));
  });

  it("email tab: validation, unverified email offers a new link", async () => {
    const post = vi.spyOn(instance, "post").mockRejectedValueOnce({ response: { status: 406 } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderLogin("/auth/login?tab=email");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email"), "arjun@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Family2026");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/not verified yet/)).toBeInTheDocument();
    post.mockResolvedValueOnce({ status: 200, data: { msg: "sent" } });
    await userEvent.click(screen.getByRole("button", { name: "Send a new verification link" }));
    await waitFor(() => expect(post).toHaveBeenLastCalledWith("/auth/resend-verification", { email: "arjun@example.com" }));
  });

  it("email sign-in success respects 'keep me signed in'", async () => {
    const post = vi.spyOn(instance, "post").mockResolvedValue({ status: 200, data: { msg: "Signed in.", data: { token: "jwt" } } });
    renderLogin("/auth/login?tab=email");
    await userEvent.type(screen.getByLabelText("Email"), "arjun@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "Family2026");
    await userEvent.click(screen.getByLabelText("Keep me signed in"));
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("App home")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/auth/login", { email: "arjun@example.com", password: "Family2026", keepSignedIn: false });
  });
});
