# Audit of the first version (24 December 2026)

## Working before the changes
Authentication, incident and task CRUD, handover draft/submit, acknowledgement, comments,
carry-forward in sequential use, dashboard, 14 API tests.

## Problems found and what was done

| # | Problem | How found | Fix |
|---|---|---|---|
| 1 | Two engineers creating drafts at once listed the same incident on both | Reproduced, 20/20 runs | Membership is derived from the item; one atomic write per move |
| 2 | Linking an item to a draft from two requests could list it twice | Code review | Conditional update on the item only |
| 3 | An edit overlapping a submit could change a submitted handover | Code review | Per-handover lock and status-filtered update |
| 4 | A failed draft edit could be half saved | Code review | All items checked first; claims rolled back |
| 5 | Delete checked, then deleted, in two steps | Code review | Single conditional delete |
| 6 | Two edits to one item could overwrite each other | Code review | Optimistic concurrency (409) |
| 7 | No security headers or rate limiting | Code review | Helmet and express-rate-limit |
| 8 | Old tokens stayed valid after a password change | Code review | Token version |
| 9 | Date range started "N x 24 hours ago" while the chart used calendar days | Code review | Both start at local midnight |
| 10 | Empty PATCH returned success | Code review | 400 |
| 11 | Dashboard and sidebar were stand-ins | Known | Replaced with the supplied components, connected to real data |

## Business rule changes
- `Handover.incidents` and `Handover.tasks` are no longer stored arrays. The API still returns
  them, built from each item's `currentHandover` and `previousHandovers`. Reason: problem 1.
- An update to an item that changed since it was read is rejected with 409.
