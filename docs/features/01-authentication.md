# 01 · Authentication & account

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (core), 3 (P2 items) | MVP | Sign in / Sign up | 1. AUTH |

## Summary
Users sign up and sign in with a mobile OTP, Google, or email + password. Invite links bring relatives
straight into a tree (invite acceptance itself ships with Members & invites in Phase 2).

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| AUTH-01 | Mobile number + 6-digit OTP (SMS; WhatsApp fallback later) | MVP | 0 (console SMS until provider chosen) |
| AUTH-02 | Sign in with Google | MVP | 0 (active when `GOOGLE_CLIENT_ID` set) |
| AUTH-03 | Email + password sign-up with email verification link | MVP | 0 |
| AUTH-04 | Forgot password: emailed link, 30 min, single use | MVP | 0 |
| AUTH-05 | "Keep me signed in" 30 days, else session ends with the browser (token 1 day) | MVP | 0 |
| AUTH-06 | Invite link: show tree + inviter → sign in/up → join with role | MVP | 2 |
| AUTH-07 | Link several sign-in methods to one account | P2 | 3 |
| AUTH-08 | Two-step verification on new devices | P2 | 3 |
| AUTH-09 | Active sessions, sign out everywhere | P2 | 3 |
| AUTH-10 | Delete account (30-day grace) — rules in 20 Privacy | MVP | 0 (API), 2 (UI) |
| AUTH-11 | Language picker on sign-in page | MVP | 0 (picker), 2 (Hindi strings) |

## API (all under `/api`)
| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | /auth/otp/request | Public | `{ phone, countryCode? }` → sends OTP. Dev/test: `devCode` in data when `EXPOSE_DEV_CODES` |
| POST | /auth/otp/verify | Public | `{ phone, otp, name?, keepSignedIn? }` → `{ token, user, isNewUser }` (name required when new) |
| POST | /auth/register | Public | `{ name, email, password }` → sends verification email (no token yet) |
| GET | /auth/verify-email?token= | Public | marks email verified → `{ token, user }` |
| POST | /auth/login | Public | `{ email, password, keepSignedIn? }` → `{ token, user }`; unverified → 406 with resend hint |
| POST | /auth/resend-verification | Public | `{ email }` (always 200, no account disclosure) |
| POST | /auth/forgot-password | Public | `{ email }` (always 200) |
| POST | /auth/reset-password | Public | `{ token, password }` |
| POST | /auth/google | Public | `{ idToken, keepSignedIn? }` → `{ token, user, isNewUser }` |
| GET | /users/me | Private | profile + trees summary + onboarding state |
| PUT | /users/me | Private | `{ name?, language?, timeZone?, dateFormat? }` |
| DELETE | /users/me | Private | `{ confirm: "DELETE" }` → schedules deletion (see 20 Privacy) |
| POST | /auth/logout | Private | bumps nothing server-side in Phase 0 (stateless); client clears cookie |

## Data
- `users`: `name`, `phone` (E.164, unique sparse), `email` (lower-case, unique sparse), `emailVerified`,
  `passwordHash`, `googleId` (unique sparse), `authProviders[]`, `language` (en|hi), `timeZone`
  (default Asia/Kolkata), `dateFormat`, `onboarding { step, treeId, completed }`, `passwordChangedAt`,
  `status` (active|blocked|pendingDeletion), `deletionRequestedAt`, `lastLoginAt`, `userType` (USER|ADMIN), timestamps.
- `otps`: `phone`, `codeHash`, `expiresAt` (5 min, TTL index), `attempts`, `lockedUntil`, `sentAt[]` (rate limit).
- `authTokens`: `user`, `type` (verifyEmail|resetPassword), `tokenHash`, `expiresAt` (TTL), `usedAt`.

## Frontend
- `modules/auth/Login.tsx` (tabs: Mobile OTP / Email; Google button), `Signup.tsx`, `ForgotPassword.tsx`,
  `ResetPassword.tsx`, `VerifyEmail.tsx`; `redux/UserModule/Auth/*`; `utils/validations/AuthValidations.ts`.
- Token saved in `ACCESS_TOKEN` cookie (30 days or session cookie). Token watcher + cross-tab logout in `routes.tsx`.
- After sign-in: onboarding not completed → `/app/onboarding`; else last-used tree → `/app/home`.

## Business rules
1. Phone: country code default +91; Indian numbers 10 digits starting 6–9; stored E.164.
2. OTP: 6 digits, hashed, 5 min expiry; 5 wrong tries → 15 min lock; resend after 30 s; max 5 sends/hour/number.
3. Password: ≥ 8 chars, ≥ 1 letter, ≥ 1 number, not in common-password list; bcrypt hashed.
4. Name: 2–80 chars, any script.
5. Existing phone/email at sign-up → "Sign in instead" without revealing other details.
6. Forgot/resend always answer 200 (no account enumeration).
7. Reset link: 30 min, single use; using it sets `passwordChangedAt`, which invalidates older tokens.
8. Google sign-in with an email that already has a password account: link after password confirmation (Phase 3, AUTH-07); Phase 0 rejects with a clear message.
9. Blocked or pending-deletion users cannot sign in (pending deletion: sign-in cancels deletion — confirm in Phase 2).
10. Never log OTPs or tokens except through the console provider in development.

## Test cases
**Unit:** phone normalisation; password rule; OTP generate/hash/compare; token expiry helpers.
**API:** OTP request→verify happy path (new + existing user); wrong OTP ×5 → lock (429 with minutes); expired
OTP; resend < 30 s → 429; 6th send in an hour → 429; register → verify → login; login before verify → 406;
wrong password → 401 generic message; forgot/reset happy path; reused/expired reset token → 400; old JWT
rejected after reset; Google with mocked verifier; `/users/me` without token → 401; invalid token → 401;
validation 400s for each field.
**Component:** Login tab switching; field errors; OTP step shows countdown and resend; success stores cookie
and navigates; Signup password rule messages.
**Browser:** sign up by phone OTP → onboarding; sign up by email → verify link → sign in; wrong OTP shows
error; sign out and back in; 5 wrong OTPs lock message.

## Status
- [x] Backend · [x] API tests · [x] Frontend · [x] Component tests · [x] Browser tests · [x] Phase 0 done — AUTH-06 (invites) in Phase 2; AUTH-07..09 in Phase 3
