# 19 · Notifications

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 2 (WhatsApp, digest 3) | MVP | Top bar bell; Settings › Notifications | 19. NOTIF |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| NOTIF-01 | In-app centre: unread count, list, mark read / all read, link; kept 90 days | MVP | 2 |
| NOTIF-02 | Email notifications | MVP | 2 |
| NOTIF-03 | WhatsApp (approved templates) | P2 | 3 |
| NOTIF-04 | Settings matrix: types × channels | MVP | 2 |
| NOTIF-05 | Weekly digest email | P2 | 3 |
| NOTIF-06 | One-click unsubscribe per type in every email | MVP | 2 |

## Defaults
| Type | App | Email | WhatsApp |
| --- | --- | --- | --- |
| Date reminders | On | On | On |
| Change waiting for my approval | On | On | Off |
| My suggestion approved/rejected | On | Off | Off |
| New photos/stories about people I manage | On | Off | Off |
| Invited to a tree | – | On | On |
| Import or chart ready | On | On | Off |
| Weekly digest | Off | On | Off |

## API
`GET /notifications?page` · `POST /notifications/read { ids | all }` · `GET/PUT /users/me/notifications` ·
`GET /notifications/unsubscribe?token=` (Public, signed token).

## Design
`NotificationService.notify(userIds, type, payload)` → writes in-app rows, queues email/WhatsApp by
preferences. Grouping: same type + actor + target within 10 minutes merges ("added 12 photos").
Quiet hours 22:00–08:00 user time for email/WhatsApp (not OTPs).

## Test cases
**Unit:** grouping, quiet hours, preference resolution. **API:** list/read/unsubscribe; TTL 90 days.
**Browser:** approval request shows bell count; marking read clears it.

## Status
- [ ] Backend · [ ] Tests · [ ] Frontend · [ ] Done
