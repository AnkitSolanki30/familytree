/**
 * Pure layout for the tree view. No React, no DOM: input = the /tree-view payload,
 * output = card positions + connector lines. Unit-tested in treeLayout.test.ts.
 */

export const CARD_W = 168;
export const CARD_H = 64;
export const PARTNER_GAP = 20;
export const SIBLING_GAP = 28;
export const V_GAP = 72;
export const ROW_H = CARD_H + V_GAP;
export const PADDING = 40;

export interface LayoutNode {
  _id: string;
  [key: string]: any;
}
export interface LayoutLink {
  _id?: string;
  parent: string;
  child: string;
  type: string;
}
export interface LayoutPartnership {
  _id?: string;
  partners: string[];
  status: string;
  order?: number;
}
export interface LayoutInput {
  mode: "family" | "pedigree" | "descendants" | "immediate";
  focusId: string | null;
  roots: string[];
  nodes: LayoutNode[];
  parentChild: LayoutLink[];
  partnerships: LayoutPartnership[];
}

export interface Card {
  id: string;
  x: number;
  y: number;
}
export interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dashed: boolean;
  kind: "partner" | "child" | "extra";
}
export interface Layout {
  cards: Card[];
  lines: Line[];
  width: number;
  height: number;
}

interface Index {
  ids: Set<string>;
  parents: Map<string, string[]>;
  children: Map<string, string[]>;
  partners: Map<string, string[]>;
  link: Map<string, LayoutLink>; // "parent>child"
  partnership: Map<string, LayoutPartnership>; // sorted "a|b"
}

const pairKey = (a: string, b: string) => [a, b].sort().join("|");
const add = (m: Map<string, string[]>, k: string, v: string) => {
  const list = m.get(k);
  if (!list) m.set(k, [v]);
  else if (!list.includes(v)) list.push(v);
};

function index(input: LayoutInput): Index {
  const ids = new Set(input.nodes.map((n) => n._id));
  const ix: Index = { ids, parents: new Map(), children: new Map(), partners: new Map(), link: new Map(), partnership: new Map() };
  for (const l of input.parentChild) {
    if (!ids.has(l.parent) || !ids.has(l.child)) continue;
    add(ix.parents, l.child, l.parent);
    add(ix.children, l.parent, l.child);
    ix.link.set(`${l.parent}>${l.child}`, l);
  }
  const sorted = [...input.partnerships].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  for (const p of sorted) {
    const [a, b] = p.partners;
    if (!ids.has(a) || !ids.has(b)) continue;
    add(ix.partners, a, b);
    add(ix.partners, b, a);
    ix.partnership.set(pairKey(a, b), p);
  }
  return ix;
}

const isDashedLink = (l?: LayoutLink) => !!l && l.type !== "biological";
const isDashedPartner = (p?: LayoutPartnership) => !!p && (p.status === "divorced" || p.status === "separated");

// ───────────────────────── descendant layout (family + descendants) ─────────────────────────

interface Group {
  partner: string | null;
  children: Unit[];
}
interface Unit {
  person: string;
  partners: string[];
  groups: Group[];
  unitWidth: number;
  childrenWidth: number;
  width: number;
}

function buildUnit(ix: Index, person: string, placed: Set<string>): Unit {
  placed.add(person);
  const partners = (ix.partners.get(person) ?? []).filter((p) => !placed.has(p));
  partners.forEach((p) => placed.add(p));

  // Children are grouped by the couple they belong to; a child shown once only.
  const groups: Group[] = partners.map((p) => ({ partner: p, children: [] }));
  const single: Group = { partner: null, children: [] };
  const pending: Array<{ child: string; group: Group }> = [];
  const take = (child: string, group: Group) => {
    if (placed.has(child)) return;
    placed.add(child);
    pending.push({ child, group });
  };
  for (const child of ix.children.get(person) ?? []) {
    const other = (ix.parents.get(child) ?? []).find((p) => p !== person);
    const group = groups.find((g) => g.partner === other) ?? single;
    take(child, group);
  }
  for (const g of groups) for (const child of ix.children.get(g.partner as string) ?? []) take(child, g);
  for (const { child, group } of pending) group.children.push(buildUnit(ix, child, placed));

  const allGroups = [...(single.children.length ? [single] : []), ...groups.filter((g) => g.children.length)];
  const unitWidth = (1 + partners.length) * CARD_W + partners.length * PARTNER_GAP;
  const kids = allGroups.flatMap((g) => g.children);
  const childrenWidth = kids.reduce((sum, k) => sum + k.width, 0) + Math.max(0, kids.length - 1) * SIBLING_GAP;
  return { person, partners, groups: allGroups, unitWidth, childrenWidth, width: Math.max(unitWidth, childrenWidth) };
}

function placeUnit(ix: Index, unit: Unit, left: number, depth: number, out: Layout, drawn: Set<string>) {
  const y = PADDING + depth * ROW_H;
  const unitLeft = left + (unit.width - unit.unitWidth) / 2;
  const xs = new Map<string, number>();
  [unit.person, ...unit.partners].forEach((id, i) => {
    const x = unitLeft + i * (CARD_W + PARTNER_GAP);
    xs.set(id, x);
    out.cards.push({ id, x, y });
  });
  // Partner lines: each partner joins the card to its left.
  unit.partners.forEach((p) => {
    const px = xs.get(p) as number;
    out.lines.push({
      x1: px - PARTNER_GAP,
      y1: y + CARD_H / 2,
      x2: px,
      y2: y + CARD_H / 2,
      dashed: isDashedPartner(ix.partnership.get(pairKey(unit.person, p))),
      kind: "partner",
    });
  });

  let childLeft = left + (unit.width - unit.childrenWidth) / 2;
  const midY = y + CARD_H + V_GAP / 2;
  for (const group of unit.groups) {
    const originX = group.partner ? (xs.get(group.partner) as number) - PARTNER_GAP / 2 : (xs.get(unit.person) as number) + CARD_W / 2;
    const originY = group.partner ? y + CARD_H / 2 : y + CARD_H;
    const centers: number[] = [];
    for (const child of group.children) {
      placeUnit(ix, child, childLeft, depth + 1, out, drawn);
      const cx = (out.cards.find((c) => c.id === child.person) as Card).x + CARD_W / 2;
      centers.push(cx);
      const parentsOfChild = [unit.person, group.partner].filter(Boolean) as string[];
      const link = parentsOfChild.map((p) => ix.link.get(`${p}>${child.person}`)).find(Boolean);
      parentsOfChild.forEach((p) => drawn.add(`${p}>${child.person}`));
      out.lines.push({ x1: cx, y1: midY, x2: cx, y2: midY + V_GAP / 2, dashed: isDashedLink(link), kind: "child" });
      childLeft += child.width + SIBLING_GAP;
    }
    if (!centers.length) continue;
    out.lines.push({ x1: originX, y1: originY, x2: originX, y2: midY, dashed: false, kind: "child" });
    const minX = Math.min(originX, ...centers);
    const maxX = Math.max(originX, ...centers);
    if (maxX > minX) out.lines.push({ x1: minX, y1: midY, x2: maxX, y2: midY, dashed: false, kind: "child" });
  }
}

function descendantLayout(input: LayoutInput, ix: Index): Layout {
  const out: Layout = { cards: [], lines: [], width: 0, height: 0 };
  const placed = new Set<string>();
  const drawn = new Set<string>();
  const roots = input.roots.filter((r) => ix.ids.has(r));
  // Anyone not reached from the roots (rare) is drawn as an extra root.
  const units: Unit[] = [];
  for (const r of roots) if (!placed.has(r)) units.push(buildUnit(ix, r, placed));
  for (const n of input.nodes) {
    if (placed.has(n._id)) continue;
    // Start from the topmost ancestor inside the view so the leftover family stays together.
    let top = n._id;
    const seen = new Set<string>();
    while (!seen.has(top)) {
      seen.add(top);
      const up = (ix.parents.get(top) ?? []).find((p) => !placed.has(p));
      if (!up) break;
      top = up;
    }
    units.push(buildUnit(ix, top, placed));
  }
  let left = PADDING;
  for (const u of units) {
    placeUnit(ix, u, left, 0, out, drawn);
    left += u.width + SIBLING_GAP * 2;
  }
  addExtraLines(input, out, drawn);
  return finish(out);
}

/** Links whose line was not drawn by the tree walk (e.g. cousin marriage): one direct connector. */
function addExtraLines(input: LayoutInput, out: Layout, drawn: Set<string>) {
  const pos = new Map(out.cards.map((c) => [c.id, c]));
  for (const l of input.parentChild) {
    const key = `${l.parent}>${l.child}`;
    if (drawn.has(key)) continue;
    const p = pos.get(l.parent);
    const c = pos.get(l.child);
    if (!p || !c) continue;
    out.lines.push({ x1: p.x + CARD_W / 2, y1: p.y + CARD_H, x2: c.x + CARD_W / 2, y2: c.y, dashed: true, kind: "extra" });
  }
}

// ───────────────────────── pedigree layout ─────────────────────────

function pedigreeLayout(input: LayoutInput, ix: Index): Layout {
  const out: Layout = { cards: [], lines: [], width: 0, height: 0 };
  const focus = input.focusId && ix.ids.has(input.focusId) ? input.focusId : input.nodes[0]?._id;
  if (!focus) return finish(out);
  const seen = new Set<string>();
  // Width of each ancestor sub-tree (leaves take one card).
  const widthOf = (id: string, guard: Set<string>): number => {
    const parents = (ix.parents.get(id) ?? []).filter((p) => !guard.has(p)).slice(0, 2);
    if (!parents.length) return CARD_W;
    const next = new Set([...guard, ...parents]);
    const sum = parents.reduce((s, p) => s + widthOf(p, next), 0) + (parents.length - 1) * SIBLING_GAP;
    return Math.max(CARD_W, sum);
  };
  const maxDepth = (id: string, guard: Set<string>): number => {
    const parents = (ix.parents.get(id) ?? []).filter((p) => !guard.has(p)).slice(0, 2);
    return parents.length ? 1 + Math.max(...parents.map((p) => maxDepth(p, new Set([...guard, p])))) : 0;
  };
  const rows = maxDepth(focus, new Set([focus]));
  /** Places a person and their ancestors; returns the person's card centre. */
  const place = (id: string, left: number, depth: number, guard: Set<string>): number => {
    seen.add(id);
    const width = widthOf(id, guard);
    const y = PADDING + (rows - depth) * ROW_H;
    const parents = (ix.parents.get(id) ?? []).filter((p) => !guard.has(p) && !seen.has(p)).slice(0, 2);
    const next = new Set([...guard, ...parents]);
    const parentCenters: number[] = [];
    let pl = left;
    for (const p of parents) {
      const pw = widthOf(p, next);
      parentCenters.push(place(p, pl, depth + 1, next));
      pl += pw + SIBLING_GAP;
    }
    // A child sits midway between its parents (or centred in its slot when none are shown).
    const cx = parentCenters.length ? parentCenters.reduce((a, b) => a + b, 0) / parentCenters.length : left + width / 2;
    out.cards.push({ id, x: cx - CARD_W / 2, y });
    if (!parents.length) return cx;
    const parentY = y - ROW_H;
    const midY = parentY + CARD_H + V_GAP / 2;
    parentCenters.forEach((pcx, i) => {
      const link = ix.link.get(`${parents[i]}>${id}`);
      out.lines.push({ x1: pcx, y1: parentY + CARD_H, x2: pcx, y2: midY, dashed: isDashedLink(link), kind: "child" });
    });
    const minX = Math.min(cx, ...parentCenters);
    const maxX = Math.max(cx, ...parentCenters);
    if (maxX > minX) out.lines.push({ x1: minX, y1: midY, x2: maxX, y2: midY, dashed: false, kind: "child" });
    out.lines.push({ x1: cx, y1: midY, x2: cx, y2: y, dashed: false, kind: "child" });
    if (parents.length === 2) {
      const [a, b] = parentCenters;
      out.lines.push({
        x1: a + CARD_W / 2,
        y1: parentY + CARD_H / 2,
        x2: b - CARD_W / 2,
        y2: parentY + CARD_H / 2,
        dashed: isDashedPartner(ix.partnership.get(pairKey(parents[0], parents[1]))),
        kind: "partner",
      });
    }
    return cx;
  };
  place(focus, PADDING, 0, new Set([focus]));
  return finish(out);
}

function finish(out: Layout): Layout {
  const maxX = out.cards.reduce((m, c) => Math.max(m, c.x + CARD_W), 0);
  const maxY = out.cards.reduce((m, c) => Math.max(m, c.y + CARD_H), 0);
  out.width = out.cards.length ? maxX + PADDING : 0;
  out.height = out.cards.length ? maxY + PADDING : 0;
  return out;
}

export function layoutTree(input: LayoutInput): Layout {
  const ix = index(input);
  if (!input.nodes.length) return { cards: [], lines: [], width: 0, height: 0 };
  return input.mode === "pedigree" ? pedigreeLayout(input, ix) : descendantLayout(input, ix);
}

/** Scale and offset so the whole layout fits a viewport (never zooms in past 1). */
export function fitToView(layout: Pick<Layout, "width" | "height">, viewW: number, viewH: number) {
  if (!layout.width || !layout.height || !viewW || !viewH) return { scale: 1, x: 0, y: 0 };
  const scale = Math.max(0.2, Math.min(1, viewW / layout.width, viewH / layout.height));
  return { scale, x: (viewW - layout.width * scale) / 2, y: Math.max(0, (viewH - layout.height * scale) / 2) };
}

/** Offset that centres one card in the viewport at a given scale. */
export function centerOn(card: Card, scale: number, viewW: number, viewH: number) {
  return { x: viewW / 2 - (card.x + CARD_W / 2) * scale, y: viewH / 2 - (card.y + CARD_H / 2) * scale };
}
