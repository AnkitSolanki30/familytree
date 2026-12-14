# 04 · People & relationships

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (P2 items in 3) | MVP | Add / edit person; tree "+" cards; side panel | 4. PER |

## Summary
Create, edit, link and delete people. Adding "Son of Arjun" creates the person and every needed link.
Approximate dates and Hindi names are first-class.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| PER-01 | Add relative of a person: Father, Mother, Spouse, Son, Daughter, Brother, Sister | MVP | 1 |
| PER-02 | Add an unconnected person; link later | MVP | 1 |
| PER-03 | Child: choose the other parent from the person's partners (or unknown) | MVP | 1 |
| PER-04 | Sibling: same parents (placeholder parents created if none) | MVP | 1 |
| PER-05 | Parent–child type: Biological, Adopted (MVP); Step, Foster, Guardian (P2) | MVP/P2 | 1 / 3 |
| PER-06 | Partners: status, start date/place, multiple in order | MVP | 1 |
| PER-07 | Edit any field; change links with before/after confirmation | MVP | 1 |
| PER-08 | Delete with summary; 30-day bin; restore brings links back | MVP | 1 |
| PER-09 | Living/deceased; death fields | MVP | 1 |
| PER-10 | Profile photo | MVP | 2 (needs file storage) |
| PER-11 | "Save & add another" | MVP | 1 |
| PER-12 | Duplicate warning while typing | P2 | 3 |
| PER-13 | Life events with date, place, description (media links in Phase 2) | MVP | 1 |
| PER-14 | Profile manager | P2 | 3 |
| PER-15 | Profile completeness % | P2 | 1 (simple version) |
| — | Unconnected people: label, filter, tray beside tree, "Link to someone" | MVP | 1 |
| PER-17 | Order of brothers & sisters: birth order for anyone with a birth date; "Change order" places the ones without a date (profile → Children / Brothers & sisters) | MVP | 1 |
| PER-18 | "I don't remember the name": person saved as "Unknown" (+ last name), `nameUnknown` flag; red row in People, red card in the tree, red in the tree's "Not linked yet" / "Family friends" lists, red badge on the profile, side panel and search results; Missing → Name filter | MVP | 1 |
| PER-16 | Family friends: mark a person as a family friend (not a relative); "Friend of" links; shown beside the tree, never in it | MVP | 1 |

## API
| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| POST | /people | people.create | create; optional `relativeOf: { personId, relation, otherParentId?, linkType? }`, `isSelf` |
| GET | /people/:id | people.view | person + family (parents, partners, children, siblings) + life events + counts |
| PUT | /people/:id | people.edit | update whitelisted fields; response includes `warnings[]` |
| DELETE | /people/:id | people.delete | soft delete with links (`deleteBatch`); response lists what was removed |
| GET | /people/bin | people.delete | deleted in last 30 days |
| POST | /people/:id/restore | people.delete | restore person + links whose other end still exists |
| POST | /relationships/parent-child | people.edit | `{ parentId, childId, type }` |
| PUT | /relationships/parent-child/:id | people.edit | `{ type, order }` |
| DELETE | /relationships/parent-child/:id | people.edit | unlink |
| POST | /relationships/partnerships | people.edit | `{ personAId, personBId, status, start?, startPlace?, end? }` |
| PUT/DELETE | /relationships/partnerships/:id | people.edit | edit / unlink |
| PUT | /people/:id/children-order | people.edit | `{ childIds }` exactly this person's children, in the new order |
| POST | /relationships/friends | people.edit | `{ personAId, personBId }` "friend of" link |
| DELETE | /relationships/friends/:id | people.edit | unlink friends |
| POST | /people/:id/events | people.edit | life event `{ type, title?, date?, place?, description? }` |
| PUT/DELETE | /life-events/:id | people.edit | edit / delete |

Every create/update returns `{ data, warnings: [{ code, message }], msg }`.

## Data
`persons`: `tree`, `firstName`, `middleName`, `lastName`, `regionalName`, `nickname`, `gender`
(male|female|other|unknown), `isLiving`, `birth { date: PartialDate, place }`, `death { date, place, finalRestPlace }`,
`gotra`, `kuldevi`, `nativePlace`, `community`, `religion`, `occupation`, `phone`, `email`, `notes`,
`photo` (Phase 2), `isPlaceholder`, `isFamilyFriend`, `searchText` (lower-case names for search), `birthSort` (yyyymmdd number),
`createdBy`, `updatedBy`, `isDeleted`, `deletedAt`, `deleteBatch`.
`parentchildren`: `tree`, `parent`, `child`, `type`, `order`, `isDeleted`, `deleteBatch`.
`partnerships`: `tree`, `partners[2]` (sorted ids), `status`, `start { date, place }`, `end { date }`, `order`, `isDeleted`, `deleteBatch`.
`friendships`: `tree`, `people[2]` (sorted ids), `isDeleted`, `deleteBatch`.
`lifeevents`: `tree`, `people[]`, `type` (education|job|migration|award|religious|custom), `title`, `date`, `place`, `description`, `isDeleted`.
**PartialDate** = `{ year, month?, day?, accuracy: exact|about|before|after|between, toYear?, toMonth?, toDay? }`.

## Fields & validation
| Field | Rule |
| --- | --- |
| firstName | required, 1–60 chars, any script |
| middleName, lastName | 0–60; child's lastName defaults to father's |
| regionalName | 0–120 |
| nickname | 0–40 |
| gender | required: male, female, other, unknown (never restricts relationships) |
| dates | valid calendar date for given parts; not in future; `between` needs `to*` after start |
| isLiving | default true if birth year > current year − 100, else false |
| death | only when not living; death ≥ birth |
| gotra, kuldevi, nativePlace, community, religion, occupation | 0–80, suggestions from values in tree |
| phone / email | valid format if given |
| notes | ≤ 5,000 |

## Business rules (each has a test)
1. No loops: a person can't become their own ancestor (checked on every parent link).
2. A person can't be linked to themselves (parent, child or partner).
3. Max 2 biological parents; more → 409 "use Adopted/Step".
4. Duplicate links (same pair) → 409.
5. Adding Father/Mother when the person already has the other parent → the two parents get a partnership
   (status married) unless one exists.
6. Adding a child with `otherParentId` → that person must be a partner of the anchor → both links created.
7. Adding a sibling with no parents → two placeholder parents ("Unknown father", "Unknown mother") created and
   marked `isPlaceholder`.
8. Warnings (not errors): parent < 12 or > 70 years older than child; marriage before age 15; living but
   born more than 110 years ago; death date before a child's birth by > 1 year (father) / any (mother).
9. Children of a couple order by birth date; undated keep `order`.
10. Delete moves person + their links to the bin with one `deleteBatch`; restore within 30 days returns the
    links whose other person is not deleted. Daily job purges older bin items.
11. Free plan: 250 people per tree (409 with upgrade message).
12. `isSelf: true` links the new person to the caller's membership (only if not linked yet).
13. All changes logged (ACT-01).
17. "Other parent" (add son/daughter, Link dialog) offers the person's spouses/partners and also "co-parents":
    people already parent of their other children but not linked as spouse (profile `family.coParents`, shown under
    Spouses & partners with "Link as spouse"). Default: the one current spouse, else the one co-parent. When there is
    nobody to offer, the form says so and links to adding a spouse.
16. Linking a parent (`POST /relationships/parent-child`) also links that parent's current spouse as the child's
    other parent (`otherParentId`: left out → the one current spouse, divorced/separated don't count; `null` → only
    this parent; an id → must be a partner). Same link type. Skipped with a note (in `warnings`) when the spouse is
    already a parent, the child already has two biological parents, or it would make a loop. Either parent can be
    unlinked afterwards from the profile. The Link dialog shows "Other parent" with the spouse chosen.
15. Sibling order (`orderChildren`, same rule in `familytree-frontend/src/utils/siblingOrder.ts`): everyone is put in
    their saved order (`parentChild.order`), then children with a birth date fill the dated places oldest first.
    So dated children are always in birth order and undated ones keep the place given to them; equal dates (twins)
    use the saved order. Saving an order writes it on the links from the person and from their partners, so both
    parents show the same order. The tree view sends links grouped by parent in this order, so the tree draws them
    left to right the same way.
14. Family friends: `relativeOf.relation = "friend"` creates the person with `isFamilyFriend: true` and a friendship
    (no last name copied, no family links). Family friends without family links are not drawn in the tree, are not
    "Not linked", get no "add parents/spouse" suggestions and can't be the tree focus (400). Labels: "Friend" for a
    direct friendship, "Family friend" otherwise. Delete/restore includes friendships. Unchecking the flag makes
    them an ordinary person who can be linked into the family.

## Frontend
- `modules/UserModule/Person/PersonForm.tsx` (page `/app/people/add?relativeOf=&relation=` and
  `/app/people/:id/edit`), sections: Relationship, Name, Birth & death, Family & culture, Contact, Privacy (Phase 2).
- `base/StandardDateInput` (day/month/year + accuracy), `base/StandardRadioChips`.
- `redux/UserModule/People/*`, `utils/validations/PersonValidations.ts`.
- Delete: `base/Models/DeleteModel` listing what will be removed.

## Test cases
**Unit (`people.helpers.ts`, `relationships.helpers.ts`, `partialDate.helpers.ts`):** date validity, compare,
sort key, accuracy rules; isLiving default; each warning; loop detection (direct, deep, through partners not
counted); max-parents check.
**API:** add each relation type; other-parent rule; sibling placeholders; each validation error; each business
rule 1–12; 404 for other tree's people; Viewer/Contributor create → 403; delete + restore; purge job.
**Component:** relationship chips change defaults (gender, last name); date input accuracy "between" shows
second date; save & add another keeps anchor; warnings shown after save.
**Browser:** add Son with other parent → appears under the couple in tree; blocked loop message; delete and
restore from bin.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 1 done — PER-05 Step/Foster/Guardian, PER-12, PER-14 in Phase 3; PER-10 photo in Phase 2
