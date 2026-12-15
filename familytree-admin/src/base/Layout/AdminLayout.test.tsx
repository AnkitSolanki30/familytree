import { screen } from "@testing-library/react";
import AdminLayout from "./AdminLayout";
import { instance } from "../../utils/apiCalls";
import { renderWithProviders, superAdmin, supportAdmin } from "../../../test/renderWithProviders";

const mockGet = () => vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: [], meta: { summary: { pending: 3 } } } });

describe("AdminLayout", () => {
  it("shows every page to a super admin, with the waiting count", async () => {
    mockGet();
    renderWithProviders(<AdminLayout />, { preloadedState: { auth: { admin: superAdmin } } });
    for (const name of ["Dashboard", "Users", "Trees", "Admins", "Audit log"]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
    expect(await screen.findByLabelText("3 waiting")).toBeInTheDocument();
    expect(screen.getByText("Super admin")).toBeInTheDocument();
  });

  it("hides the Admins page from support admins", () => {
    mockGet();
    renderWithProviders(<AdminLayout />, { preloadedState: { auth: { admin: supportAdmin } } });
    expect(screen.queryByRole("link", { name: "Admins" })).not.toBeInTheDocument();
    expect(screen.getByText("Support")).toBeInTheDocument();
  });
});
