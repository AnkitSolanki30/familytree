import { screen } from "@testing-library/react";
import Dashboard from "./Dashboard";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin } from "../../../../test/renderWithProviders";

const days = Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${String(i + 2).padStart(2, "0")}`, count: i === 13 ? 4 : i % 3 }));

describe("Dashboard", () => {
  it("shows the four figures, the sign-up chart and what needs attention", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({
      status: 200,
      data: {
        data: {
          users: 120,
          newUsers: 9,
          activeUsers: 64,
          trees: 41,
          treesInBin: 2,
          people: 3180,
          signupsPerDay: days,
          attention: { pendingRequests: 3, pendingPasswordResets: 2, expiredTempPasswords: 1, blockedUsers: 0 },
        },
      },
    });
    renderWithProviders(<Dashboard />, { preloadedState: { auth: { admin: superAdmin } } });
    expect(await screen.findByTestId("stat-users")).toHaveTextContent("120");
    expect(screen.getByText("9 new in the last 7 days")).toBeInTheDocument();
    expect(screen.getByTestId("stat-active")).toHaveTextContent("64");
    expect(screen.getByTestId("stat-trees")).toHaveTextContent("41");
    expect(screen.getByText("2 deleted, in the bin")).toBeInTheDocument();
    expect(screen.getByTestId("stat-people")).toHaveTextContent("3180");
    const total = days.reduce((s, d) => s + d.count, 0);
    expect(screen.getByRole("img", { name: `Sign-ups per day for the last 14 days, ${total} in total` })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Access requests waiting\s*3/ })).toHaveAttribute("href", "/access-requests");
    expect(screen.getByRole("link", { name: /Password resets waiting\s*2/ })).toHaveAttribute("href", "/access-requests?view=resets");
    expect(screen.getByRole("link", { name: /Temporary passwords expired\s*1/ })).toHaveAttribute("href", "/users?filter=mustChangePassword");
  });

  it("says so when the figures cannot be loaded", async () => {
    vi.spyOn(instance, "get").mockRejectedValue(new Error("down"));
    renderWithProviders(<Dashboard />);
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  });
});
