import { fireEvent, render, screen } from "@testing-library/react";
import TreeCanvas, { TreeViewData } from "./TreeCanvas";
import { treeViewData } from "../../../test/fixtures";

const transform = () => (document.querySelector(".tree_layer") as HTMLElement).style.transform;
const parse = (t: string) => {
  const m = t.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/);
  return m ? { x: Number(m[1]), y: Number(m[2]), scale: Number(m[3]) } : null;
};

describe("TreeCanvas wheel", () => {
  const setup = (interactive = true) => {
    render(<TreeCanvas data={treeViewData as unknown as TreeViewData} interactive={interactive} label="Tree" />);
    return screen.getByRole("region", { name: "Tree" });
  };

  it("plain scroll moves the tree (no zoom) and does not scroll the page", () => {
    const region = setup();
    const before = parse(transform())!;
    const notPrevented = fireEvent.wheel(region, { deltaY: 100, deltaX: 30 });
    expect(notPrevented).toBe(false);
    const after = parse(transform())!;
    expect(after.scale).toBe(before.scale);
    expect(after.y).toBe(before.y - 100);
    expect(after.x).toBe(before.x - 30);
  });

  it("shift + scroll moves sideways", () => {
    const region = setup();
    const before = parse(transform())!;
    fireEvent.wheel(region, { deltaY: 50, shiftKey: true });
    const after = parse(transform())!;
    expect(after.x).toBe(before.x - 50);
    expect(after.y).toBe(before.y);
  });

  it("Ctrl or ⌘ + scroll zooms: scrolling down zooms out, up zooms in", () => {
    const region = setup();
    const start = parse(transform())!.scale;
    fireEvent.wheel(region, { deltaY: 100, ctrlKey: true });
    const out = parse(transform())!.scale;
    expect(out).toBeLessThan(start);
    fireEvent.wheel(region, { deltaY: -100, metaKey: true });
    fireEvent.wheel(region, { deltaY: -100, metaKey: true });
    expect(parse(transform())!.scale).toBeGreaterThan(out);
  });

  it("previews (not interactive) ignore the wheel and let the page scroll", () => {
    const region = setup(false);
    const before = transform();
    expect(fireEvent.wheel(region, { deltaY: 100, ctrlKey: true })).toBe(true);
    expect(transform()).toBe(before);
  });
});
