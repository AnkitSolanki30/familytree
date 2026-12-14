import { arrangeSiblings, canSwap, moveSibling } from "./siblingOrder";

const kid = (id: string, birthSort: number | null, order: number) => ({ _id: id, birthSort, order });
const ids = (l: { _id: string }[]) => l.map((c) => c._id);

describe("sibling order", () => {
  const kids = [kid("A", null, 0), kid("B", 19960000, 1), kid("C", null, 2), kid("D", 19920000, 3), kid("E", null, 4)];

  it("dated in birth order, undated keep their place", () => {
    expect(ids(arrangeSiblings(kids))).toEqual(["A", "D", "C", "B", "E"]);
  });

  it("undated children move freely; dated children cannot jump over each other", () => {
    const list = arrangeSiblings(kids).map((c, i) => ({ ...c, order: i }));
    expect(ids(moveSibling(list, 4, -1))).toEqual(["A", "D", "C", "E", "B"]);
    expect(ids(moveSibling(list, 0, 1))).toEqual(["D", "A", "C", "B", "E"]);
    // D (1992) and C swap places; B stays after D.
    expect(ids(moveSibling(list, 2, -1))).toEqual(["A", "C", "D", "B", "E"]);
    expect(canSwap([kid("x", 1990, 0), kid("y", 1995, 1)], 0, 1)).toBe(false);
    expect(canSwap([kid("x", 1990, 0), kid("y", 1990, 1)], 0, 1)).toBe(true);
    expect(canSwap(list, 0, -1)).toBe(false);
    expect(canSwap(list, 4, 1)).toBe(false);
  });
});
