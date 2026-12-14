# 14 · Hints, data checks & merge

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 3 (other-tree matches 4) | P2 | Hints & data checks; Merge duplicates | 14. HINT |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| HINT-01 | Data checks after each change + nightly: date order, unlikely ages, living > 110, missing key data | P2 | 3 |
| HINT-02 | Duplicate scoring (name similarity incl. script/spelling variants, birth year ±2, shared relatives) ≥ 70% | P2 | 3 |
| HINT-03 | Hints page: tiles as filters; list with type, description, score, actions | P2 | 3 |
| HINT-04 | Fix / Compare & merge / Not the same – Ignore (never shown again) | P2 | 3 |
| HINT-05 | Merge screen: per-field choice; relations, media, stories, sources combined; preview | P2 | 3 |
| HINT-06 | Merge keeps everything, redirects old ids, notifies adders, undo 30 days | P2 | 3 |
| HINT-07 | Matches in other "Searchable" trees → "Ask to connect" | P3 | 4 |
| HINT-08 | Hint badge counts | P2 | 3 |
| HINT-09 | Resolved hints list | P2 | 3 |

## Design
`hints.helpers.ts`: pure checks + `duplicateScore(a, b, graph)` (weights: name 40, birth year 20, parents 20,
partners 10, children 10; same-name grandfather/grandson must score < 70). Merge runs in a transaction with
one `batchId` for undo.

## Test cases
Unit: each check; scoring incl. grandfather/grandson case and Devanagari/Latin pair. API: merge result and
undo exactness; only Owner/Editor merge. Browser: duplicate hint → merge → one person with all children.

## Status
- [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
