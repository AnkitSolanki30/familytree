# 08 · Relationship finder & kinship terms

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (REL-08 label), 3 (finder + terms), 4 (more languages) | MVP / P2 | Relationship finder | 8. REL |

## Summary
Shows how any two people are related, in English and in Indian kinship terms.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| REL-08 | "Relation to you" label on cards, list rows and profiles (English) | MVP | 1 |
| REL-01 | Pick A and B, swap, find | P2 | 3 |
| REL-02 | English relationship via blood and marriage | P2 | 1 (engine), 3 (UI) |
| REL-03 | Kinship term both directions (e.g. bua ka beta / mama ka beta) | P2 | 3 |
| REL-04 | Path diagram with common ancestors | P2 | 3 |
| REL-05 | "Show in tree" highlights the path | P2 | 3 |
| REL-06 | Quick answers table | P2 | 3 |
| REL-07 | Term language: Hindi, English; Gujarati, Marathi, Tamil, Bengali later | P2 / P3 | 3 / 4 |

## Engine (Phase 1, `graph.helpers.ts`, unit-tested)
`relationLabel(graph, fromId, toId)`:
1. Same person → "You".
2. Blood: find common ancestor(s) minimising up+down. up = steps from A, down = steps from B.
   - up 0: child, grandchild, great-grandchild…; down 0: parent, grandparent, great-grandparent…
   - 1/1: brother/sister (half-brother/sister when one shared parent)
   - 1/≥2: nephew/niece, grand-nephew…; ≥2/1: uncle/aunt, great-uncle…
   - ≥2/≥2: Nth cousin M times removed (N = min−1, M = |up−down|)
3. Marriage: partner → husband/wife/partner; spouse of my blood relative → son-in-law, daughter-in-law,
   brother/sister-in-law, uncle/aunt (by marriage), else "<relative>'s husband/wife"; my partner's blood relative →
   father/mother-in-law, brother/sister-in-law, stepson/stepdaughter, else "<wife>'s <relative>".
4. No path → "Not related in this tree". Deeper than 10 steps → English only.
5. Gendered words from the target's gender; unknown/other → neutral (parent, sibling, child).

## API
| Method | Path | Permission | Phase |
| --- | --- | --- | --- |
| GET | /people/:id/relation?to= | people.view | 1 |
| GET | /relationship-finder?a=&b=&lang= | people.view | 3 |
| CRUD | /admin/kinship-terms | admin | 3 |

## Data (Phase 3)
`kinshipterms`: `language`, `pathCode` (e.g. `F.Z.S` father's sister's son), `ageQualifier` (elder|younger|any),
`targetGender`, `term`. Admin-managed data, not code.

## Business rules
1. Shortest path; if two equal paths (cousin marriage), show both.
2. Terms depend on side, gender and relative age (tau vs chacha); unknown age → show both.

## Test cases
**Unit:** every label in rule 2–5 (parent, grandparent ×3, sibling, half-sibling, uncle, great-uncle, nephew,
1st/2nd cousin, removed, in-laws, step-child, unrelated, cousin marriage).
**API:** label returned in list/profile; other tree's id → 404.
**Browser (Phase 3):** Arjun → Rohan = "First cousin" + "bua ka beta".

## Status
- [x] Phase 1 label (relation to you on profile, list, search; `GET /people/:id/relation`) · [ ] Phase 3 finder · [ ] Done
