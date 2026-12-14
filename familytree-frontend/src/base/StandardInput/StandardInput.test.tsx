import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StandardInput from "./StandardInput";
import { Required } from "../../utils/validationsUtils";

describe("StandardInput", () => {
  it("passes the value (not the event) to onChange", async () => {
    const onChange = vi.fn();
    render(<StandardInput label="First name" name="firstName" value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("First name"), "A");
    expect(onChange).toHaveBeenCalledWith("A", "firstName");
  });

  it("shows the validation message only when showError is on", () => {
    const { rerender } = render(<StandardInput label="Name" value="" onChange={() => {}} validations={[Required()]} />);
    expect(screen.queryByText("This field is required")).not.toBeInTheDocument();
    rerender(<StandardInput label="Name" value="" onChange={() => {}} validations={[Required()]} showError />);
    expect(screen.getByText("This field is required")).toBeInTheDocument();
  });
});
