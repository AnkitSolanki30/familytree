# 10 · Family timeline

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 3 (history layer 4) | P2 | Family timeline | 10. TIME |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| TIME-01 | All events (births, marriages, deaths, life events, family events) grouped by decade, newest/oldest first | P2 | 3 |
| TIME-02 | Item: date (accuracy), title, linked people, place, media/story count, type tag | P2 | 3 |
| TIME-03 | Year-range slider; drag a window to filter | P2 | 3 |
| TIME-04 | Filters: branch, event type, person | P2 | 3 |
| TIME-05 | World/India history layer (admin list) | P3 | 4 |
| TIME-06 | "+ Add event" for one or more people | P2 | 3 |

## API
`GET /timeline?from=&to=&types=&branch=&person=&order=` (people.view) — merged from persons, partnerships,
life events, family events; privacy applied.

## Business rules
1. about/before/after sort by main year; between by start. 2. Undated in a final "Undated" group.

## Test cases
Unit: merge + sort with mixed accuracies. API: range filter counts. Browser: slide to 1960–1995 → only those events.

## Status
- [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
