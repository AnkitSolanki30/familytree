# 02 · Onboarding

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 1 (step 4 in 2, tour in 3) | MVP | Create your first tree | 2. ONB |

## Summary
A wizard that builds a real tree in under 3 minutes: you, parents, spouse & children, then invites.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| ONB-01 | Step 1 About you: first/last name, gender, birth date/year, birth place, gotra → creates tree + own person, links membership | MVP | 1 |
| ONB-02 | Step 2 Parents: father & mother cards (name, birth year, living); skippable | MVP | 1 |
| ONB-03 | Step 3 Spouse & children: 0–n spouses, children per spouse | MVP | 1 |
| ONB-04 | Step 4 Invite family | MVP | 2 (Phase 1 shows a short "coming soon" note and Finish) |
| ONB-05 | Live tree preview | MVP | 1 |
| ONB-06 | Progress bar, Back/Next, saved after each step, resume | MVP | 1 |
| ONB-07 | "Import a GEDCOM file instead" | MVP | 2 (with import) |
| ONB-08 | "Skip for now" → tree with only me → Home | MVP | 1 |
| ONB-09 | Tree name suggested "<Last name> Parivar", editable at the end | MVP | 1 |
| ONB-10 | 3-tip product tour | P2 | 3 |

## API
Uses `POST /trees`, `POST /people` (`isSelf`, `relativeOf`), `PUT /people/:id`, and
`PUT /users/me/onboarding { step, treeId, completed }`.

## Frontend
`modules/UserModule/Onboarding/OnboardingWizard.tsx` with `StepAboutYou`, `StepParents`, `StepFamily`,
`StepFinish`, `TreePreview` (uses `treeLayout`).

## Business rules
1. Father + mother added here are linked as a couple.
2. Year-only dates allowed (accuracy exact, year precision).
3. User's gotra is suggested (not forced) for the father.
4. Unknown parent name → placeholder person allowed ("Unknown father").
5. Re-running a step edits the people created earlier (no duplicates) — wizard keeps their ids.
6. Single parent, adoption, same-sex partners: no warnings.

## Test cases
**API:** onboarding state saved/resumed; steps create correct links (covered by 04 tests).
**Component:** each step's validation; Back keeps values; preview updates; Skip.
**Browser:** full wizard → Home shows tree with me, parents (as couple), spouse, 2 children; close at step 3
and sign in again → resumes at step 3; Skip → Home with only me.

## Status
- [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 1 done — step 4 invites in Phase 2
