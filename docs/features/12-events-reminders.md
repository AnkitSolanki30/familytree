# 12 · Events, reminders & calendar

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 2 (tithi, family events, sync 3; festivals 4) | MVP | Events & reminders | 12. EVT |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| EVT-01 | Yearly events generated from people: birthdays (living), anniversaries (married, both living), death anniversaries | MVP | 2 (computed in 1 for Home) |
| EVT-02 | Month calendar + list view | MVP | 2 |
| EVT-03 | Next 30 days panel with "turns 30" / "35 years" and "Send wish" (WhatsApp/email link) | MVP | 2 |
| EVT-04 | Shraddh by Hindu calendar (tithi) | P2 | 3 |
| EVT-05 | Show tithi beside dates | P2 | 3 |
| EVT-06 | Create family event (title, date/time, place, invitees) | P2 | 3 |
| EVT-07 | RSVP | P2 | 3 |
| EVT-08 | Reminder settings: types, channels (app, email; WhatsApp P2), lead time | MVP | 2 |
| EVT-09 | Google Calendar / iCal feed | P2 | 3 |
| EVT-10 | Festivals | P3 | 4 |

## API
`GET /events/calendar?month=YYYY-MM` · `GET /events/upcoming?days=30` (people.view) — computed, not stored.
Phase 3: `/family-events` CRUD + `/family-events/:id/rsvp`.

## Reminder job
`@Cron` every 15 min: for each user whose local time is 08:00–08:14, send due reminders (lead time per
setting), de-duplicated by `{user, eventKey, date}` in `remindersent`.

## Business rules
1. Year-only birth → no birthday event. 29 Feb → 28 Feb in non-leap years.
2. Deceased → birthday stops, death anniversary starts (if death date).
3. Divorce/death of a partner → anniversary stops.
4. Private people's dates hidden from members without access.
5. Reminders in the user's time zone at 08:00.

## Test cases
**Unit:** date generation across year end, leap years, accuracy rules. **API:** calendar month contents;
privacy filtering. **Job:** sends once, at 08:00 local, respects lead time and channels.
**Browser:** add a living person with birthday in 5 days → appears in Next 30 days.

## Status
- [ ] Backend · [ ] Job · [ ] Tests · [ ] Frontend · [ ] Done
