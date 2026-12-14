# 18 · Activity log, suggestions & approvals, undo

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (recording), 2 (history + undo), 3 (suggestions) | MVP / P2 | Activity & approvals; profile › Change history | 18. ACT |

## Summary
Every change is recorded with field-level before/after values, can be reviewed and undone. In Phase 3,
Contributors' edits become suggestions that Owners/Editors approve.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| ACT-01 | Record every create/update/delete/merge/import/role change: who, when, record, field before/after | MVP | 0 |
| ACT-02 | Change history table with filters (member, type, date range) and links | MVP | 2 |
| ACT-03 | Undo a single change if the record has not changed since; restore deleted items | MVP | 2 |
| ACT-04 | Contributor edits saved as suggestions (old → new), hidden until approved | P2 | 3 |
| ACT-05 | Approvals list; approve / reject with reason; contributor notified | P2 | 3 |
| ACT-06 | Suggestions expire after 60 days | P2 | 3 |
| ACT-07 | Keep activity for the tree's life; deleted people's values purged after 30 days | MVP | 2 |

## Phase 0 deliverable: `ActivityLogService`
```ts
activityLogService.log(req, {
  action: 'person.updated',          // <entity>.<created|updated|deleted|restored|merged|...>
  entityType: 'person', entityId,
  description: 'Edited Kamla Devi',  // short, from messages
  changes: [{ field: 'birth.year', from: 1943, to: 1942 }],
  batchId?: string,                  // groups imports/merges for undo as one unit
});
```
- Reads `tree` and `user_id` from `req.headers`. Never throws into the caller (logs its own errors).
- `diffChanges(before, after, fields)` helper (unit-tested) builds `changes`.

## API
| Method | Path | Permission | Phase |
| --- | --- | --- | --- |
| GET | /activity?page&limit&actor&entityType&entityId&from&to | activity.view | 1 (home: last 5), 2 (full) |
| POST | /activity/:id/undo | activity.undo | 2 |
| GET | /suggestions?status=pending | suggestions.review | 3 |
| POST | /suggestions/:id/approve · /reject | suggestions.review | 3 |

## Data
`activitylogs`: `tree`, `actor`, `action`, `entityType`, `entityId`, `description`, `changes[{field,from,to}]`,
`batchId`, `undoneBy`, `undoneAt`, `createdAt`. Index `{ tree, createdAt: -1 }`, `{ tree, entityType, entityId }`.
`suggestions` (Phase 3): `tree`, `author`, `entityType`, `entityId`, `changes`, `status`, `reviewedBy`, `reason`, `expiresAt`.

## Business rules
1. Activity about people hidden from a member (Phase 2 privacy) is hidden from that member.
2. Undo is refused when the record changed after the logged change (show the conflict).
3. Undo of a batch (import/merge) reverses the whole batch.
4. Undo itself is logged.
5. Approving a suggestion applies it as the approver; log shows both names.

## Test cases
**Unit:** `diffChanges` (nested fields, dates, arrays, unchanged fields skipped).
**API (Phase 0/1):** creating/updating/deleting a person/tree writes one log with correct changes; logging
failure does not fail the request; list is tree-scoped (other tree's logs never returned).
**API (Phase 2):** undo field edit; undo conflict; restore deleted person via undo; Viewer undo → 403.
**Browser (Phase 2):** edit a birth year, undo from history, value restored.

## Status
- [x] Phase 0 recording (ActivityLogService + GET /activity) · [ ] Phase 2 history/undo · [ ] Phase 3 suggestions · [ ] Done
