# API Contract

All paths start with `/api`. Officer calls send the officer secret in the `X-Officer-Key` header. A missing or wrong key returns 401.

| Method and path | Who | What it does |
| --- | --- | --- |
| `GET /nights/{id}` | Anyone with the link | Everything the page shows, without Discord IDs or officer notes |
| `GET /nights` | Officers | Lists nights, newest first |
| `POST /nights` | Officers | Creates a night from an event link, raids and sheet links |
| `PATCH /nights/{id}` | Officers | Changes details, raids, targets or status |
| `POST /nights/{id}/refresh` | Anyone with the link | Reads Raid-Helper and softres.it again, at most once a minute |
| `POST /nights/{id}/signups` | Officers | Adds a person by hand |
| `POST /sheets/{id}/paste` | Officers | Loads reserves from a pasted CSV |
| `PUT /matches` | Officers | Saves a signup and character match |
| `POST /nights/{id}/split` | Officers | Returns a suggestion without saving it |
| `PUT /nights/{id}/rosters` | Officers | Saves rosters, bench and pins |
| `POST /nights/{id}/finish` | Officers | Confirms who raided and writes weekly saves |
| `GET /nights/{id}/export` | Officers | Downloads the night as a spreadsheet |
| `GET /settings`, `PATCH /settings` | Officers | Reads or changes targets, important items and pairs |
| `POST /settings/officer-link` | Officers | Replaces the officer link and turns off the old one |

## Rules

- Every save includes the `version` it was based on. An outdated version returns 409 with the current data, and the page shows both.
- Links are checked before use. The server only contacts `raid-helper.xyz` and `softres.it`, and builds each address from the ID alone.
- If a refresh fails, the reply still holds the last good data, its age and which site failed.

## Split reply

For each raid, the reply holds its slots and a list of notes:

- missing role or buff
- contested item and who wants it
- open pug spots and the role each should fill

It also lists the bench, with a reason for each person.
