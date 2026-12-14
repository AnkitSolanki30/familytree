import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DeleteModel from "./DeleteModel";

describe("DeleteModel", () => {
  it("keeps the delete button disabled until the exact text is typed", async () => {
    const onConfirm = vi.fn();
    render(<DeleteModel title="Delete tree" body="Sure?" confirmText="Sharma Parivar" onConfirm={onConfirm} onClose={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Type "Sharma Parivar" to confirm'), "sharma parivar");
    expect(button).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Type "Sharma Parivar" to confirm'));
    await userEvent.type(screen.getByLabelText('Type "Sharma Parivar" to confirm'), "Sharma Parivar");
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onConfirm).toHaveBeenCalled();
  });

  it("confirms straight away when no text is required, and can be cancelled", async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<DeleteModel title="Remove" body="Sure?" confirmLabel="Remove" onConfirm={onConfirm} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onConfirm).toHaveBeenCalled();
  });
});
