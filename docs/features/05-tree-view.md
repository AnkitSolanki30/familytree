# 05 · Tree view

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (fan, hourglass, collapse, export in 3) | MVP | Family tree view | 5. VIEW |

## Summary
The interactive chart of the family: Family, Pedigree and Descendants views with pan, zoom, search and a
side panel for the selected person.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| VIEW-01 | Family view: grandparents' line down through all descendants and partners (default) | MVP | 1 |
| VIEW-02 | Pedigree: direct ancestors, 2–8 generations | MVP | 1 |
| VIEW-03 | Descendants of a person/couple, 2–8 generations | MVP | 1 |
| VIEW-04 | Fan chart | P2 | 3 |
| VIEW-05 | Hourglass | P2 | 3 |
| VIEW-06 | Generations selector 2–8, remembered per user | MVP | 1 |
| VIEW-07 | Pan (drag), zoom (buttons, Ctrl+scroll), fit to screen | MVP | 1 |
| VIEW-08 | Card: initials/photo, name, years, grey when deceased, "You" | MVP | 1 |
| VIEW-09 | Click selects + side panel; double-click re-centres | MVP | 1 |
| VIEW-10 | Dashed "+ Add parent/child/spouse" cards (people.create only) | MVP | 1 |
| VIEW-11 | Collapse/expand branch | P2 | 3 |
| VIEW-12 | Highlight line to home person | P2 | 3 |
| VIEW-13 | Generation labels | MVP | 1 |
| VIEW-14 | Search jumps to a person | MVP | 1 |
| VIEW-15 | Private cards for hidden living people | MVP | 2 (with privacy) |
| VIEW-16 | Export view as PNG/PDF | P2 | 3 |
| — | "Unconnected people" tray with Link action | MVP | 1 |
| — | Mouse/trackpad: scroll (and Shift + scroll, two-finger swipe) moves around the tree; Ctrl/⌘ + scroll or pinch zooms around the pointer; the page itself doesn't scroll or zoom while over the tree. Previews (Home, setup) ignore the wheel | MVP | 1 |
| — | Generations list goes from 2 to the number of generations in the tree; the tree opens with all of them ("N generations (all)"). `GET /tree-view` without `generations` → all; returns `generations` and `totalGenerations`; max 30. Bigger family views climb further up so the top ancestor fits | MVP | 1 |
| — | "Family friends" list beside the tree (with who they are friends of); never drawn in the tree | MVP | 1 |

## API
| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| GET | /tree-view?mode=family|pedigree|descendants&focus=&generations= | people.view | sub-graph to draw |

Response `data`: `{ focusId, roots: [personId], nodes: [{ _id, name, initials, years, gender, isLiving,
isSelf, isPlaceholder, generation }], parentChild: [{ _id, parent, child, type }], partnerships: [{ _id,
partners, status }], unconnected: [{ _id, name }], friends: [{ _id, name, years, friendOf: [{ _id, name }] }] }`. Focus defaults to member home person → tree home person
→ my person → oldest person.

## Layout (frontend, pure functions in `utils/treeLayout.ts`, unit-tested)
- **Descendant layout** (Family + Descendants): unit = person + partners in order; children grouped under
  the couple they belong to; subtree width = max(unit width, sum of children widths + gaps); a person already
  placed (cousin marriage) is not drawn twice — an extra connector line is drawn instead.
- **Pedigree layout:** focus at bottom; each person's parents above, centred over them; leaves get slots.
- Output `{ cards: [{ id, x, y }], lines: [{ x1, y1, x2, y2, dashed }] , width, height }`; rendered as absolute
  cards + one SVG for lines inside a CSS-transformed canvas (pan/zoom).
- Lines: solid biological, dashed adopted/step/foster; dashed partner line for divorced/separated.

## Business rules
1. A person appears once per view.
2. Partners drawn in partnership order.
3. Mode switch keeps the selected person.
4. 1,000 visible cards render and pan at 60 fps on a mid-range laptop (no re-layout while panning).

## Test cases
**Unit (backend `graph.helpers.ts`):** sub-graph per mode and depth; roots for family mode; generation numbers;
unconnected list.
**Unit (frontend `treeLayout.ts`):** no overlapping cards (single child, many children, multiple partners,
remarriage, cousin marriage); pedigree centring; lines count.
**API:** each mode; invalid mode/generations → 400; focus from another tree → 404; empty tree returns self only.
**Component:** cards render; click opens panel; double-click refocuses; Viewer sees no "+" cards; mode buttons.
**Browser:** design scenario (4 generations) visible; switch modes; search jumps; fit to screen; 1,000-person
seeded tree opens in < 2 s.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 1 done — adding relatives from the tree uses the side panel's "Add relative" menu (no "+" ghost cards yet)
