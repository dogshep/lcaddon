# API: Officer Links and Activity Log

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md). Every call here needs an officer key, sent as today.

| Call | What it does |
| --- | --- |
| `GET /officers` | Names, last used days, which one is you, and whether the shared link is on |
| `POST /officers` | Adds an officer by name and returns their key once |
| `POST /officers/{id}/replace` | Returns a new key once. The old one stops working |
| `DELETE /officers/{id}` | Removes an officer |
| `POST /officers/shared-off` | Turns the shared link off. Refused for the shared link itself |
| `GET /activity?officer=&night=&after=` | Up to 50 entries, newest first, and where to continue |

`POST /settings/officer-link`, which replaced the shared link, is removed.

## Rules

- A key is only ever in the reply that creates it. Hashes are never sent.
- Every route that changes something names its activity sentence, and a test fails if one does not.
- `POST /schedule/run` records what it posts as the weekly schedule, even when an officer's front page set it off. **Post now** is recorded as the officer.
