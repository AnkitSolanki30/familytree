import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GlobalSearch from "./GlobalSearch";
import { instance } from "../../utils/apiCalls";
import { renderWithProviders, signedInState } from "../../../test/renderWithProviders";

describe("GlobalSearch", () => {
  it("Ctrl+K focuses; arrows + Enter open the profile", async () => {
    const get = vi.spyOn(instance, "get").mockResolvedValue({
      status: 200,
      data: {
        data: [
          { _id: "p1", name: "Suresh Sharma", relationToMe: "Father", years: "b. 1965" },
          { _id: "p2", name: "Suresh Verma", relationToMe: "Not related in this tree", years: "" },
        ],
      },
    });
    renderWithProviders(<GlobalSearch />, { state: signedInState(), extraRoutes: [{ path: "/app/people/:personId", element: <div>Profile page</div> }], route: "/app/home", path: "/app/home" });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const box = screen.getByRole("combobox", { name: "Search people" });
    expect(box).toHaveFocus();
    await userEvent.type(box, "suresh");
    expect(await screen.findByText("Father · b. 1965")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/people/search", expect.objectContaining({ params: { q: "suresh" } }));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(await screen.findByText("Profile page")).toBeInTheDocument();
  });

  it("says when no one is found", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: [] } });
    renderWithProviders(<GlobalSearch />, { state: signedInState() });
    await userEvent.type(screen.getByRole("combobox", { name: "Search people" }), "zzz");
    expect(await screen.findByText("No one found")).toBeInTheDocument();
  });

  it("marks people whose name is not known", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: [{ _id: "u1", name: "Unknown Sharma", relationToMe: "Brother", years: "", nameUnknown: true }] } });
    renderWithProviders(<GlobalSearch />, { state: signedInState() });
    await userEvent.type(screen.getByRole("combobox", { name: "Search people" }), "unk");
    expect(await screen.findByText("Name not known")).toHaveClass("ft_badge", "red");
  });
});
