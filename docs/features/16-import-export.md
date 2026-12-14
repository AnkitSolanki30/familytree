# 16 · Import, export & backup

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 2 (merge-import, Excel, undo, ZIP 3; Drive 4) | MVP | Import / Export | 16. IO |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| IO-01 | Import GEDCOM 5.5.1 and 7.0 (≤ 50 MB / 50,000 people): people, families, events, places, notes, sources | MVP | 2 |
| IO-02 | Import into a new tree / merge into current | MVP / P2 | 2 / 3 |
| IO-03 | Import review: found/new/existing/needs decision; Merge, Add, Skip | P2 | 3 |
| IO-04 | Excel/CSV import with template | P2 | 3 |
| IO-05 | Background import with progress; notify when done; per-line errors | MVP | 2 |
| IO-06 | Undo whole import within 7 days | P2 | 3 |
| IO-07 | Export GEDCOM 5.5.1 (all or branch) | MVP | 2 |
| IO-08 | Export Excel | P2 | 3 |
| IO-09 | Full backup ZIP (data + media), link 7 days | P2 | 3 |
| IO-10 | "Hide living people's details" on every export (default on) | MVP | 2 |
| IO-11 | Weekly backup to Google Drive | P3 | 4 |
| IO-12 | Help page: exporting from Ancestry, MyHeritage, FamilySearch, RootsMagic | MVP | 2 |

## Design
`gedcom.parser.helpers.ts` / `gedcom.writer.helpers.ts` (pure, heavily unit-tested with sample files).
Custom tags `_GOTRA`, `_KULDEVI`, `_NATIVE`, `_REGNAME`, `_COMMUNITY`. Date phrases (ABT, BEF, AFT, BET … AND …)
map to PartialDate accuracy. Encoding detection (UTF-8, ANSEL, ANSI). Imports run as background jobs
(`importjobs` collection with status/progress/errors, all writes share one `batchId`).

## API
`POST /io/import` (io.import, multipart) → job id · `GET /io/import/:jobId` · `POST /io/export { format, branchPersonId?, hideLiving }` (io.export).

## Test cases
**Unit:** parser/writer round-trip (export → import equals original, incl. custom fields and partial dates);
malformed lines reported with line numbers; encodings. **API:** plan-limit pre-check stops before writing;
5,000-person file < 2 min. **Browser:** import sample file → new tree with the right people count.

## Status
- [ ] Parser/writer · [ ] Jobs · [ ] Tests · [ ] Frontend · [ ] Done
