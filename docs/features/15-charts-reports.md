# 15 · Charts, reports & statistics

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 3 (fan, poster, family book, print 4) | P2 | Charts & reports | 15. RPT |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| RPT-01 | Ancestor, Descendant (P2); Fan, Wall poster (P3) | P2 / P3 | 3 / 4 |
| RPT-02 | Settings: start, generations, paper A4–A0, orientation, fields, style, language | P2 | 3 |
| RPT-03 | Preview; download vector PDF and PNG | P2 | 3 |
| RPT-04 | Saved chart settings | P3 | 4 |
| RPT-05 | Order a printed poster | P3 | 4 |
| RPT-06 | Reports: family group sheet, descendants, birthday list, member contacts (P2); family book (P3) | P2 / P3 | 3 / 4 |
| RPT-07 | Statistics: surnames, average lifespan, oldest living, completeness, per generation, places | P2 | 3 |

## Design
Server-side PDF with Puppeteer + EJS templates (`pdfTemplates/`), reusing the frontend layout algorithm
(shared pure module) for chart positions. Charts > 500 people generated as background jobs, link valid 7 days.
Privacy: "Hide living people's details" on by default.

## Test cases
Unit: page fitting / "too wide" warning. API: job lifecycle; privacy applied. Browser: 4-generation descendant
chart downloads a PDF.

## Status
- [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
