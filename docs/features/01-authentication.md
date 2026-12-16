# 01 · Authentication & account

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (core), 3 (P2 items) | MVP | Sign in / Sign up | 1. AUTH |

## Summary
New people **request login** (name, email, mobile). A super admin approves the request in the separate admin
console (`familytree-admin`, see 24 Admin panel), which creates the account with a **temporary password** the
admin shares. At first sign-in the person must choose their own password. After that they sign in with email +
password, or with Google (which creates the account directly). Mobile-code sign-in still exists in the API for
existing accounts but is hidden in the website until an SMS provider is set up. Invite links bring relatives
straight into a tree (invite acceptance itself ships with Members & invites in Phase 2).

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| AUTH-01 | Mobile number + 6-digit OTP (SMS; WhatsApp fallback later) | MVP | 0 (console SMS until provider chosen) |
| AUTH-02 | Sign in with Google | MVP | 0 (active when `GOOGLE_CLIENT_ID` set) |
| AUTH-03 | ~~Email + password self sign-up~~ replaced by AUTH-12 (verification link kept for older accounts) | MVP | 0 |
| AUTH-04 | Forgot password: ask a super admin, who sets a temporary password (AUTH-13). The emailed link (30 min, single use) is kept in the API for later but not shown | MVP | 1 |
| AUTH-05 | "Keep me signed in" 30 days, else session ends with the browser (token 1 day) | MVP | 0 |
| AUTH-06 | Invite link: show tree + inviter → sign in/up → join with role | MVP | 2 |
| AUTH-07 | Link several sign-in methods to one account | P2 | 3 |
| AUTH-08 | Two-step verification on new devices | P2 | 3 |
| AUTH-09 | Active sessions, sign out everywhere | P2 | 3 |
| AUTH-10 | Delete account (30-day grace) — rules in 20 Privacy | MVP | 0 (API), 2 (UI) |
| AUTH-11 | Language picker on sign-in page | MVP | 0 (picker), 2 (Hindi strings) |
| AUTH-12 | Request login: name, email, mobile → pending request; one open request per email/mobile | MVP | 1 |
| AUTH-13 | Temporary password (7 days) from the admin; first sign-in must change it (current, new, confirm) | MVP | 1 |
| AUTH-14 | Mobile-code sign-in only for existing accounts (no new accounts through it) | MVP | 1 |
| AUTH-16 | Change password any time with the current one: website Settings → My account → Change password, and the admin console's menu → Change password. Other devices are signed out; this one keeps a new session with the same "keep me signed in" choice. Accounts without a password (Google or mobile code only) see how to add one via Forgot password | MVP | 1 |
| AUTH-15 | 5 attempts per device in 10 minutes (sign-in, admin sign-in, Google, request login, forgot password; right or wrong), then that device waits 10 minutes for all of them | MVP | 1 |

## API (all under `/api`)
| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | /auth/otp/request | Public | `{ phone, countryCode? }` → sends OTP. Dev/test: `devCode` in data when `EXPOSE_DEV_CODES` |
| POST | /auth/otp/verify | Public | `{ phone, otp, keepSignedIn? }` → `{ token, user }`; unknown number → 403 "request login first" |
| POST | /auth/access-request | Public† | `{ name, email, phone, countryCode? }` → 201 pending request; account/request exists → 409 |
| POST | /auth/change-password | Private* | `{ currentPassword, newPassword, confirmPassword, keepSignedIn? }` → `{ token, user }` (new token; older ones end) |
| GET | /auth/verify-email?token= | Public | marks email verified → `{ token, user }` |
| POST | /auth/login | Public† | `{ email, password, keepSignedIn? }` → `{ token, user }` (`user.mustChangePassword`); unverified → 406; expired temporary password → 403 |
| POST | /auth/resend-verification | Public | `{ email }` (always 200, no account disclosure) |
| POST | /auth/password-help | Public† | `{ email }` → always 200 with the same message; queues a request for a super admin (active family accounts only) |
| POST | /auth/forgot-password | Public† | `{ email }` (always 200). Emailed link; not used by the app for now |
| POST | /auth/reset-password | Public | `{ token, password }` |
| POST | /auth/google | Public† | `{ idToken, keepSignedIn? }` → `{ token, user, isNewUser }` |
| GET | /users/me | Private | profile + trees summary + onboarding state |
| PUT | /users/me | Private | `{ name?, language?, timeZone?, dateFormat? }` |
| DELETE | /users/me | Private | `{ confirm: "DELETE" }` → schedules deletion (see 20 Privacy) |
| POST | /auth/logout | Private | bumps nothing server-side in Phase 0 (stateless); client clears cookie |

\* While `mustChangePassword` is true, only `GET /users/me` and `POST /auth/change-password` work; every other
private route answers 403 with `error: "Password Change Required"` (routes opt in with `@AllowDuringPasswordChange()`).
`POST /auth/register` was removed.

† Counted by the attempt limit (AUTH-15), together with `POST /admin/auth/login`. The 6th attempt from one device
within 10 minutes answers 429 "Too many attempts from this device. Please wait 10 minutes and try again." and the
device stays blocked on all these routes for 10 minutes; trying again does not extend it.

## Data
- `users`: `name`, `phone` (E.164, unique sparse), `email` (lower-case, unique sparse), `emailVerified`,
  `passwordHash`, `googleId` (unique sparse), `authProviders[]`, `language` (en|hi), `timeZone`
  (default Asia/Kolkata), `dateFormat`, `onboarding { step, treeId, completed }`, `passwordChangedAt`,
  `status` (active|blocked|pendingDeletion), `deletionRequestedAt`, `lastLoginAt`, `userType` (USER|ADMIN),
  `adminRole` (super_admin|support, admins only), `mustChangePassword`, `tempPasswordExpiresAt`, timestamps.
- `accessRequests`: `name`, `email`, `phone` (E.164), `status` (pending|approved|rejected), `reviewedBy`,
  `reviewedAt`, `rejectReason`, `user` (the account made on approval), timestamps. Unique email and phone among pending.
- `otps`: `phone`, `codeHash`, `expiresAt` (5 min, TTL index), `attempts`, `lockedUntil`, `sentAt[]` (rate limit).
- `authTokens`: `user`, `type` (verifyEmail|resetPassword), `tokenHash`, `expiresAt` (TTL), `usedAt`.
- `passwordResetRequests`: `user`, `email`, `status` (pending|done|dismissed), `handledBy`, `handledAt`,
  timestamps. One pending request per account.
- `attemptLimits`: `key` (device network address), `hits[]` (attempt times in the window), `blockedUntil`;
  removed a day after the last attempt (TTL).

## Frontend
- `modules/AuthModule/Login.tsx` (email + password, Google button, "Request login" link), `Signup.tsx` (request
  login → "Request sent"), `ChangePassword.tsx` (first sign-in, using the shared `base/ChangePasswordForm`, also used in Settings → My account), `ForgotPassword.tsx` ("Ask for a new password"),
  `ResetPassword.tsx` and `VerifyEmail.tsx` (older email links); `redux/UserModule/Auth/*`; `utils/validations/AuthValidations.ts`.
- Backend: `modules/auth` (controller, service, Google verifier, OTP/token/access-request/password-reset models);
  accounts stay in `modules/user`; the attempt limit is `shared/attemptLimit` (guard, model, `clientIp`).
- Token saved in `ACCESS_TOKEN` cookie (30 days or session cookie). Token watcher + cross-tab logout in `routes.tsx`.
- `PASSWORD_CHANGE` cookie marks "must choose a password"; `RequireAuth` sends the user to `/auth/change-password`,
  and the API helper does the same on a `Password Change Required` 403 (e.g. signed in on another device).
- After sign-in: onboarding not completed → `/app/onboarding`; else last-used tree → `/app/home`.

## Business rules
1. Phone: country code default +91; Indian numbers 10 digits starting 6–9; stored E.164.
2. OTP: 6 digits, hashed, 5 min expiry; 5 wrong tries → 15 min lock; resend after 30 s; max 5 sends/hour/number.
3. Password: ≥ 8 chars, ≥ 1 letter, ≥ 1 number, not in common-password list; bcrypt hashed.
4. Name: 2–80 chars, any script.
5. Existing phone/email at sign-up → "Sign in instead" without revealing other details.
6. Forgot password and resend always answer 200 with the same message (no account enumeration). Asking again
   while a request waits adds nothing. Blocked, deleted and admin accounts get no request.
7. Reset link: 30 min, single use; using it sets `passwordChangedAt`, which invalidates older tokens.
8. Google sign-in with an email that already has a password account: link after password confirmation (Phase 3, AUTH-07); Phase 0 rejects with a clear message.
9. Blocked or pending-deletion users cannot sign in (pending deletion: sign-in cancels deletion — confirm in Phase 2).
10. Never log OTPs or tokens except through the console provider in development.
11. Request login: name 2–80, valid email, valid mobile; refused when an account or an open request already
    uses the email or mobile. A rejected request can be sent again.
12. Temporary password: 12 easy-to-read characters (`Kx7m-42Pq-Ra9v`), stored only as a hash, shown to the
    admin once, valid 7 days. The approved account counts as email-verified.
13. Changing the password needs the current one, a new one that follows rule 3 and differs from the current one,
    and a matching confirmation. It ends every older session and returns a new token.
15. Attempt limit: the device is the visitor's network address, taken as the left-most valid address in
    `X-Forwarded-For` (the Render proxies and the static sites' `/api` rewrite add their own after it), else the
    connection address. Browsers cannot set that header; a script could, so the per-account lock (10 wrong
    passwords → 15 minutes) stays as the second layer. People on one Wi-Fi share a counter. Kept in MongoDB
    (one atomic update per attempt), so restarts and parallel requests cannot slip past. `ATTEMPT_LIMIT_MAX`
    changes the 5 (tests use a large number); `0` turns it off in an emergency.
14. Blocked accounts get 403 with `error: "Account Blocked"`; both apps then end the session. An admin's
    "Sign out everywhere" (`sessionsValidAfter`) ends every older session with 401.

## Test cases
**Unit:** phone normalisation; password rule; OTP generate/hash/compare; token expiry helpers.
**API:** request login (saved, validated, duplicates 409, rejected can retry); approve → first sign-in →
only `/users/me` and change-password work → change rules → new token, old token 401; expired temporary
password 403; register route 404; OTP for an unknown number 403; OTP request→verify happy path (existing user); wrong OTP ×5 → lock (429 with minutes); expired
OTP; resend < 30 s → 429; 6th send in an hour → 429; unverified older account → 406 → verify link → login;
wrong password → 401 generic message; password help (same answer for every email, one request per account,
parallel asks); attempt limit (5 then 429 on every counted route, other devices free, block not extended, 10-minute
window, parallel tries, other routes free, 0 = off, address rules); forgot/reset happy path; reused/expired reset token → 400; old JWT
rejected after reset; Google with mocked verifier; `/users/me` without token → 401; invalid token → 401;
validation 400s for each field.
**Component:** Settings change password (field checks, mismatch, new session saved with the same 30-day/1-day choice, wrong current password keeps the fields, no-password note); Login shows only email + password; field errors; temporary password → change-password page;
Request login validation and "Request sent"; Forgot password asks the admin and shows the neutral answer; Choose password rules, new session, sign out; route guards.
**Browser:** change password in Settings (wrong current refused, still signed in, old password refused, new one works); request login on the website → approve in the admin console → first sign-in → choose password →
onboarding → temporary password no longer works; family member refused by the admin console; forgot password →
super admin sets a temporary password under Password resets → old password refused → choose password → home;
cross-tab sign out.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 0 done — AUTH-06 (invites) in Phase 2; AUTH-07..09 in Phase 3
