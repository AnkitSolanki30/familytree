import { CARD_H, CARD_W, centerOn, fitToView, Layout, LayoutInput, layoutTree, ROW_H } from "./treeLayout";

const node = (id: string) => ({ _id: id });
const bio = (parent: string, child: string, type = "biological") => ({ parent, child, type });
const pair = (a: string, b: string, status = "married", order = 0) => ({ partners: [a, b], status, order });

const input = (over: Partial<LayoutInput>): LayoutInput => ({
  mode: "family",
  focusId: null,
  roots: [],
  nodes: [],
  parentChild: [],
  partnerships: [],
  ...over,
});

const card = (l: Layout, id: string) => {
  const c = l.cards.find((x) => x.id === id);
  if (!c) throw new Error(`no card ${id}`);
  return c;
};

/** No two cards in one row overlap. */
const expectNoOverlap = (l: Layout) => {
  const rows = new Map<number, number[]>();
  l.cards.forEach((c) => rows.set(c.y, [...(rows.get(c.y) ?? []), c.x]));
  for (const xs of rows.values()) {
    const sorted = [...xs].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i += 1) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(CARD_W);
  }
};

describe("descendant layout", () => {
  it("empty input", () => {
    expect(layoutTree(input({}))).toEqual({ cards: [], lines: [], width: 0, height: 0 });
  });

  it("a single person", () => {
    const l = layoutTree(input({ roots: ["a"], nodes: [node("a")] }));
    expect(l.cards).toHaveLength(1);
    expect(l.width).toBeGreaterThan(CARD_W);
  });

  it("a couple with one child: child centred under the couple, one row down", () => {
    const l = layoutTree(
      input({ roots: ["d"], nodes: ["d", "m", "c"].map(node), parentChild: [bio("d", "c"), bio("m", "c")], partnerships: [pair("d", "m")] }),
    );
    const d = card(l, "d");
    const m = card(l, "m");
    const c = card(l, "c");
    expect(m.y).toBe(d.y);
    expect(m.x).toBeGreaterThan(d.x);
    expect(c.y).toBe(d.y + ROW_H);
    const coupleCenter = (d.x + m.x + CARD_W) / 2;
    expect(Math.abs(c.x + CARD_W / 2 - coupleCenter)).toBeLessThan(1);
    expect(l.lines.filter((x) => x.kind === "partner")).toHaveLength(1);
  });

  it("many children do not overlap and the parent unit is centred over them", () => {
    const kids = ["k1", "k2", "k3", "k4", "k5"];
    const l = layoutTree(
      input({ roots: ["p"], nodes: ["p", ...kids].map(node), parentChild: kids.map((k) => bio("p", k)) }),
    );
    expectNoOverlap(l);
    const xs = kids.map((k) => card(l, k).x);
    const mid = (Math.min(...xs) + Math.max(...xs) + CARD_W) / 2;
    expect(Math.abs(card(l, "p").x + CARD_W / 2 - mid)).toBeLessThan(1);
  });

  it("multiple partners: children grouped under the right couple; divorced line dashed", () => {
    const l = layoutTree(
      input({
        roots: ["s"],
        nodes: ["s", "ex", "w", "a", "b"].map(node),
        parentChild: [bio("s", "a"), bio("ex", "a"), bio("s", "b"), bio("w", "b")],
        partnerships: [pair("s", "ex", "divorced", 0), pair("s", "w", "married", 1)],
      }),
    );
    expectNoOverlap(l);
    expect(card(l, "ex").x).toBeLessThan(card(l, "w").x);
    expect(card(l, "a").x).toBeLessThan(card(l, "b").x);
    const partnerLines = l.lines.filter((x) => x.kind === "partner");
    expect(partnerLines.map((x) => x.dashed)).toEqual([true, false]);
  });

  it("adopted children get a dashed line", () => {
    const l = layoutTree(input({ roots: ["p"], nodes: ["p", "c"].map(node), parentChild: [bio("p", "c", "adopted")] }));
    expect(l.lines.some((x) => x.kind === "child" && x.dashed)).toBe(true);
  });

  it("a person is drawn once (cousin marriage) and gets an extra connector", () => {
    // gp → a, b ; a → x ; b → y ; x married y ; x+y → z
    const l = layoutTree(
      input({
        roots: ["gp"],
        nodes: ["gp", "a", "b", "x", "y", "z"].map(node),
        parentChild: [bio("gp", "a"), bio("gp", "b"), bio("a", "x"), bio("b", "y"), bio("x", "z"), bio("y", "z")],
        partnerships: [pair("x", "y")],
      }),
    );
    expect(l.cards.map((c) => c.id).sort()).toEqual(["a", "b", "gp", "x", "y", "z"]);
    expectNoOverlap(l);
    expect(l.lines.filter((x) => x.kind === "extra")).toHaveLength(1);
  });

  it("deep trees and wide trees never overlap", () => {
    const nodes = [node("r")];
    const links: Array<{ parent: string; child: string; type: string }> = [];
    for (let i = 0; i < 4; i += 1) {
      nodes.push(node(`c${i}`));
      links.push(bio("r", `c${i}`));
      for (let j = 0; j < 3; j += 1) {
        nodes.push(node(`g${i}${j}`));
        links.push(bio(`c${i}`, `g${i}${j}`));
      }
    }
    const l = layoutTree(input({ roots: ["r"], nodes, parentChild: links }));
    expect(l.cards).toHaveLength(nodes.length);
    expectNoOverlap(l);
    expect(new Set(l.cards.map((c) => c.y)).size).toBe(3);
  });

  it("people not reachable from the roots are still drawn", () => {
    const l = layoutTree(input({ roots: ["a"], nodes: ["a", "lonely"].map(node) }));
    expect(l.cards).toHaveLength(2);
    expectNoOverlap(l);
  });
});

describe("pedigree layout", () => {
  it("focus at the bottom, parents above and centred", () => {
    const l = layoutTree(
      input({
        mode: "pedigree",
        focusId: "me",
        nodes: ["me", "d", "m", "gd", "gm"].map(node),
        parentChild: [bio("d", "me"), bio("m", "me"), bio("gd", "d"), bio("gm", "d")],
        partnerships: [pair("d", "m"), pair("gd", "gm")],
      }),
    );
    const me = card(l, "me");
    const d = card(l, "d");
    const m = card(l, "m");
    expect(d.y).toBe(me.y - ROW_H);
    expect(card(l, "gd").y).toBe(me.y - 2 * ROW_H);
    expect(me.x + CARD_W / 2).toBeCloseTo((d.x + CARD_W / 2 + m.x + CARD_W / 2) / 2);
    expectNoOverlap(l);
    expect(l.lines.filter((x) => x.kind === "partner")).toHaveLength(2);
    expect(l.height).toBe(me.y + CARD_H + 40);
  });

  it("focus alone", () => {
    const l = layoutTree(input({ mode: "pedigree", focusId: "me", nodes: [node("me")] }));
    expect(l.cards).toEqual([{ id: "me", x: 40, y: 40 }]);
  });
});

describe("viewport helpers", () => {
  it("fit never zooms past 1 and centres", () => {
    expect(fitToView({ width: 400, height: 200 }, 800, 600)).toEqual({ scale: 1, x: 200, y: 200 });
    const big = fitToView({ width: 4000, height: 1000 }, 800, 600);
    expect(big.scale).toBeCloseTo(0.2);
    expect(fitToView({ width: 0, height: 0 }, 800, 600)).toEqual({ scale: 1, x: 0, y: 0 });
  });
  it("centres a card", () => {
    expect(centerOn({ id: "a", x: 0, y: 0 }, 1, 800, 600)).toEqual({ x: 400 - CARD_W / 2, y: 300 - CARD_H / 2 });
  });
});
