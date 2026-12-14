# 17 · Members, invites & roles

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (member APIs for transfer), 2 (invites + UI), 3 (requests) | MVP | Members & roles | 17. MEM |

## Summary
The Owner brings family into the tree and controls what each member can do.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| MEM-01 | Invite by phone (SMS/WhatsApp) or email: name, contact, role, optional person | MVP | 2 |
| MEM-02 | Copy invite link (role; 14 days; optional max uses) | MVP | 2 |
| MEM-03 | Invite from profile / Add person form | MVP | 2 |
| MEM-04 | Members table: member, contact, linked person, role (Owner edits), last active, remove | MVP | 0 (API), 2 (UI) |
| MEM-05 | Pending invites: status, sent date, resend, cancel | MVP | 2 |
| MEM-06 | On joining, confirm which person you are | MVP | 2 |
| MEM-07 | Role permission table on the page | MVP | 2 |
| MEM-08 | Request to join from a public link; Owner approves | P2 | 3 |
| MEM-09 | Remove member: access ends at once; contributions stay | MVP | 0 (API), 2 (UI) |

## API
| Method | Path | Permission | Phase |
| --- | --- | --- | --- |
| GET | /trees/current/members | members.view | 0 |
| PUT | /trees/current/members/:id | members.manage | 0 |
| DELETE | /trees/current/members/:id | members.manage | 0 |
| POST | /invites | members.invite | 2 — `{ name, phone?, email?, role, personId? }` |
| POST | /invites/link | members.invite | 2 — `{ role, maxUses? }` → url |
| GET | /invites?status= | members.invite | 2 |
| POST | /invites/:id/resend · DELETE /invites/:id | members.invite | 2 |
| GET | /invites/public/:token | Public | 2 — tree name + inviter only |
| POST | /invites/accept | signed in | 2 — `{ token }` → membership |
| POST | /trees/current/claim-person | tree.view | 2 — `{ personId }` |

## Data
`invites`: `tree`, `invitedBy`, `name`, `phone`, `email`, `role`, `person`, `tokenHash`, `expiresAt`,
`maxUses`, `uses`, `status` (pending|accepted|cancelled|expired), timestamps.

## Business rules
1. Editors may invite only Contributor/Viewer; only Owner sets Editor.
2. One pending invite per contact per tree; max 20 invites/hour/tree.
3. Link valid 14 days; expired/used shows "Request new invite" which notifies the inviter.
4. One account ↔ one person per tree; second claim of the same person goes to the Owner.
5. Invite messages contain inviter + tree name only.
6. Removing a member keeps their contributions with their name.

## Test cases
**API:** each rule above; accept flow creates membership with role; expired token → 410/400; Editor invites
Editor → 403; duplicate pending → 409; rate limit → 429; removed member's next request → 403.
**Component:** invite form validation (phone or email required); role options limited for Editors.
**Browser:** Owner invites by email (dev console code) → second browser context accepts → appears in table.

## Status
- [x] Phase 0 API (list, change role, remove) · [ ] Phase 2 · [ ] Phase 3 · [ ] Done
