import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import StandardDateInput from "./StandardDateInput";
import { emptyDateForm } from "../../utils/personUtils";

const Harness = ({ onValue }: { onValue: (v: any) => void }) => {
  const [v, setV] = useState(emptyDateForm());
  return (
    <StandardDateInput
      label="Birth date"
      name="birth"
      value={v}
      onChange={(next) => {
        setV(next);
        onValue(next);
      }}
      error=""
    />
  );
};

describe("StandardDateInput", () => {
  it("any part can be left empty; 'between' shows a second date", async () => {
    const onValue = vi.fn();
    render(<Harness onValue={onValue} />);
    expect(screen.getByRole("group", { name: "Birth date" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Birth date year"), "19a40");
    expect(screen.getByLabelText("Birth date year")).toHaveValue("1940");
    expect(screen.queryByLabelText("Birth date year (to)")).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Birth date accuracy"), "between");
    await userEvent.type(screen.getByLabelText("Birth date year (to)"), "1945");
    expect(onValue).toHaveBeenLastCalledWith(expect.objectContaining({ year: "1940", accuracy: "between", toYear: "1945", month: "" }));
  });

  it("shows an error", () => {
    render(<StandardDateInput label="Death date" name="d" value={emptyDateForm()} onChange={() => undefined} error="The death date cannot be in the future." />);
    expect(screen.getByText("The death date cannot be in the future.")).toBeInTheDocument();
  });
});
