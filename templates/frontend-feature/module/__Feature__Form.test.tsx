import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import store from "../../../redux/store";
import { instance } from "../../../utils/apiCalls";
import __Feature__Form from "./__Feature__Form";

// One test per form rule and per success/failure path from docs/features/<NN>-__feature__.md
describe("__Feature__Form", () => {
  const renderForm = (onSaved = vi.fn()) =>
    render(
      <Provider store={store}>
        <__Feature__Form onSaved={onSaved} onCancel={vi.fn()} />
      </Provider>,
    );

  it("shows required errors and does not call the API when empty", async () => {
    const post = vi.spyOn(instance, "post");
    renderForm();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByText("Name is required")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("saves and calls onSaved", async () => {
    vi.spyOn(instance, "post").mockResolvedValue({ status: 201, data: { msg: "Saved" } });
    const onSaved = vi.fn();
    renderForm(onSaved);
    await userEvent.type(screen.getByLabelText("Name"), "Test");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSaved).toHaveBeenCalled();
  });
});
