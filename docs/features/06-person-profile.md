# 06 · Person profile

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (media 2, sources/comments/hints 3) | MVP | Person profile | 6. PROF |

## Summary
One page shows everything about one person: facts, life timeline, family, media, stories and history.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| PROF-01 | Header: photo/initials, full name, life dates & places, age / age at death, generation, relation to viewer, tags (gotra, native place, occupation) | MVP | 1 |
| PROF-02 | Counters: children, grandchildren, photos | MVP | 1 (photos in 2) |
| PROF-03 | Tabs: Overview, Timeline, Family, Photos & media, Sources, Stories, Change history | MVP | 1 (Overview, Timeline, Family, Change history), 2 (media, stories), 3 (sources) |
| PROF-04 | Life timeline in date order with "+ Add life event" | MVP | 1 |
| PROF-05 | Photos & documents grid | MVP | 2 |
| PROF-06 | Stories (written 2, audio 3) | MVP | 2 |
| PROF-07 | Personal details panel + Family panel with links | MVP | 1 |
| PROF-08 | Hints panel | P2 | 3 |
| PROF-09 | Privacy & contributors: visibility, manager, last edited by/when | MVP | 1 (last edited), 2 (visibility) |
| PROF-10 | Actions: Edit, View in tree, How am I related?, Share link; Print (P2) | MVP | 1 (Edit, View in tree, Share), 3 (related, print) |
| PROF-11 | Sources & citations | P2 | 3 |
| PROF-12 | Comments | P2 | 3 |
| PROF-13 | Change history tab | MVP | 1 (read-only), 2 (undo) |

## API
`GET /people/:id` (04) returns: person, `relationToMe`, `generation`, `age`, `family { parents, partners,
children, siblings }`, `timeline` (birth, partnerships, children's births, life events, death — sorted),
`counts { children, grandchildren }`, `lastEdited { by, at }`. Change history uses `GET /activity?entityType=person&entityId=`.

## Frontend
`modules/UserModule/Person/PersonProfile.tsx` + `ProfileHeader.tsx`, `ProfileTimeline.tsx`, `ProfileFamily.tsx`,
`ProfileDetails.tsx`, `ProfileHistory.tsx`; `LifeEventModel` (add/edit life event).

## Business rules
1. Hidden fields (privacy, Phase 2) are not shown at all.
2. Relation label only when the viewer is linked to a person.
3. Undated events go last, labelled "Date unknown".
4. Long notes show 6 lines + "Read more".
5. Age: living → today − birth (needs full date for exact, else "about N"); deceased → age at death.

## Test cases
**API:** profile shape; timeline order with mixed accuracies; age rules; counts; another tree → 404.
**Component:** header for living vs deceased; tabs switch; add life event validation; Viewer sees no Edit.
**Browser:** open grandparent → "Your grandfather", age at death, events in order; add life event appears.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 1 done — print view in Phase 3
