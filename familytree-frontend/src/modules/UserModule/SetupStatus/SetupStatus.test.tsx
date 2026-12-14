import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import store from "../../../redux/store";
import SetupStatus from "./SetupStatus";
import { instance } from "../../../utils/apiCalls";

describe("SetupStatus", () => {
  it("shows API and database as up when /health answers", async () => {
    vi.spyOn(instance, "get").mockResolvedValue({ status: 200, data: { data: { db: "up" } } });
    render(
      <Provider store={store}>
        <SetupStatus />
      </Provider>,
    );
    expect(await screen.findByTestId("status-api")).toHaveTextContent("up");
    expect(screen.getByTestId("status-db")).toHaveTextContent("up");
  });

  it("shows API down when the request fails", async () => {
    vi.spyOn(instance, "get").mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <Provider store={store}>
        <SetupStatus />
      </Provider>,
    );
    expect(await screen.findByTestId("status-api")).toHaveTextContent("down");
  });
});
