# 22 · Plans & billing

| Phase | Priority | Design page | SRS section |
| --- | --- | --- | --- |
| 0 (limits + meter), 3 (payments), 4 (coupons, trial) | MVP / P2 | Settings › Plan; side-menu usage | 22. BILL |

## Plans
| | Free | Premium |
| --- | --- | --- |
| Price | ₹0 | [PRICE TBD] / year |
| People per tree | 250 | Unlimited |
| Storage | 2 GB | 50 GB |
| Charts | Ancestor, Descendant | All |
| AI tools | – | Yes (fair use) |
| Video | – | Yes |

## Requirements
| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| BILL-01 | Plan per tree, paid by Owner or any member | P2 | 3 |
| BILL-02 | Indian gateway: UPI, cards, net banking; monthly/yearly; GST invoice | P2 | 3 |
| BILL-03 | Usage meter; warnings at 80% / 100% | MVP / P2 | 0 / 3 |
| BILL-04 | Upgrade, downgrade, cancel at period end, auto-renew toggle | P2 | 3 |
| BILL-05 | Over limits after downgrade: nothing deleted, adding blocked | P2 | 3 |
| BILL-06 | Coupons, 14-day trial | P3 | 4 |

## Design
Limits read from `config.limits` via one `planLimits(tree)` helper used by people/media creation.
Payments: webhook-driven (`/billing/webhook`, signature verified), idempotent by gateway event id.

## Test cases
Unit: planLimits. API (3): webhook signature, idempotency, upgrade within 1 min. Browser (3): test-mode UPI upgrade.

## Status
- [ ] Phase 0 limits · [ ] Gateway chosen · [ ] Phase 3 · [ ] Done
