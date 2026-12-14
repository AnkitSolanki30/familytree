# 21 · Settings, language & calendar

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (account, tree), 2 (language, notifications), 3 (tithi, security) | MVP | Settings | 21. SET |

## Summary
Personal and tree preferences, in one Settings page with sections: My account, This tree, Notifications,
Language & dates, Plan & billing, Security.

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| SET-01 | My account: photo, name, email, mobile (re-verify on change), "I am in this tree as" | MVP | 0 (name), 1 (person link), 2 (photo, email/phone change) |
| SET-02 | This tree: name, description, cover, home person, default chart view, delete/transfer | MVP | 0 (name, delete), 1 (home person, default view), 2 (cover) |
| SET-03 | App language English + Hindi; all UI text in translation files | MVP | 2 |
| SET-04 | Date format choice | MVP | 2 |
| SET-05 | Hindu calendar (tithi) beside dates | P2 | 3 |
| SET-06 | Time zone (default from browser) | MVP | 0 |
| SET-07 | Notifications matrix (see 19) | MVP | 2 |
| SET-08 | Security: change password, sessions, two-step | P2 | 3 |

## API
Uses `/users/me` (01) and `/trees/current` (03). Phase 2 adds `PUT /users/me/email` and `/users/me/phone`
(each with verification) and `PUT /users/me/notifications`.

## Frontend
`modules/UserModule/Settings/SettingsBoard.tsx` with left section nav; `AccountSettings.tsx`,
`TreeSettings.tsx` (Phase 0); later sections added in their phases. Translations (Phase 2): `src/i18n/en.json`,
`hi.json`; components read text through one `t("key")` helper — chosen in Phase 2 before strings multiply.

## Business rules
1. Changing email or phone requires verifying the new value before it is saved.
2. Switching language changes UI text only; user-entered names stay as entered.
3. Time zone drives reminder times (Phase 2).

## Test cases
**API:** update name (valid/invalid); time zone must be a valid IANA zone → 400 otherwise; Phase 2 email
change sends verification and keeps old email until verified.
**Component:** account form validation and save; tree settings visible only with tree.edit.
**Browser:** rename myself and see it in the top bar; Owner renames tree; Editor sees tree settings read-only.

## Status
- [x] Phase 0 (account details, time zone, tree details, delete/leave tree, deleted trees, delete account) · [ ] Phase 1 · [ ] Phase 2 · [ ] Phase 3 · [ ] Done
