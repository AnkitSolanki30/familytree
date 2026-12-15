import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Trees from "./Trees";
import { instance } from "../../../utils/apiCalls";
import { renderWithProviders, superAdmin } from "../../../../test/renderWithProviders";

describe("Trees", () => {
  it("lists trees with owner, counts and status; shows members by name and role only", async () => {
    const get = vi.spyOn(instance, "get").mockImplementation(async (url: string) => {
      if (url === "/admin/trees")
        return {
          status: 200,
          data: {
            data: [
              { _id: "t1", name: "Sharma Parivar", owner: { _id: "u1", name: "Arjun Sharma", email: "arjun@example.com" }, peopleCount: 42, membersCount: 3, createdAt: "2026-12-03T10:00:00Z", isDeleted: false, restorableDaysLeft: null },
              { _id: "t2", name: "Old Tree", owner: { _id: "u2", name: "Kavya", email: null }, peopleCount: 7, membersCount: 1, createdAt: "2026-12-01T10:00:00Z", isDeleted: true, restorableDaysLeft: 25 },
            ],
            meta: { totalPages: 1 },
          },
        };
      return { status: 200, data: { data: { tree: { _id: "t1", name: "Sharma Parivar" }, members: [{ _id: "m1", role: "OWNER", user: { _id: "u1", name: "Arjun Sharma" } }, { _id: "m2", role: "EDITOR", user: { _id: "u3", name: "Priya Sharma" } }] } } };
    });
    renderWithProviders(<Trees />, { preloadedState: { auth: { admin: superAdmin } } });
    expect(await screen.findByText("Sharma Parivar")).toBeInTheDocument();
    expect(screen.getByText("arjun@example.com")).toBeInTheDocument();
    expect(screen.getByText("In bin · 25 days to restore")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show members of Sharma Parivar" }));
    const panel = await screen.findByRole("region", { name: "Tree members" });
    expect(within(panel).getByText("Arjun Sharma · Owner")).toBeInTheDocument();
    expect(within(panel).getByText("Priya Sharma · Editor")).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith("/admin/trees/t1/members");
  });
});
