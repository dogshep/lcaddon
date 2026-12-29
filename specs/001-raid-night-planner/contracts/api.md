# API Contract

All paths start with `/api`. Officer calls send the officer secret in the `X-Officer-Key` header. A missing or wrong key returns 401.

| Method and path | Who | What it does |
| --- | --- | --- |
| `GET /nights/{id}` | Anyone with the link | Everything the page shows, without Discord IDs or officer notes |
| `GET /nights` | Officers | Lists nights, newest first |
| `POST /nights` | Officers | Creates a night from an event link, raids and sheet links |
| `PATCH /nights/{id}` | Officers | Changes details, raids, targets or status |
| `DELETE /nights/{id}` | Officers | Deletes a night, its rosters and its weekly saves |
| `POST /nights/{id}/refresh` | Anyone with the link | Reads Raid-Helper and softres.it again, at most once a minute |
| `PUT /nights/{id}/notes/{person}` | Officers | Saves a note about a person |
| `POST /nights/{id}/google-sheet` | Officers | Writes the night to the Google Sheet again |
| `POST /nights/{id}/signups` | Officers | Adds a person by hand |
| `PATCH /nights/{id}/signups/{person}` | Officers | Corrects a person's class and spec, undoes that, marks them as a main or alt, or removes someone added by hand |
| `POST /sheets/{id}/paste` | Officers | Loads reserves from a pasted CSV |
| `PUT /matches` | Officers | Saves a signup and character match |
| `PUT /backups` | Officers | Saves the tank and healer specs a person can also play ([010](../../010-backup-roles/plan.md)) |
| `PUT /anchors` | Officers | Adds or removes someone whom splits spread evenly ([015](../../015-anchors/plan.md)) |
| `GET /nights/{id}/tags?people=` | Officers | Discord user IDs of these people, read again from the other sites and never saved ([019](../../019-missing-signups/plan.md)) |
| `PUT /nights/{id}/unlisted` | Officers | Stops listing someone as missing, or lists them again |
| `POST /nights/{id}/split` | Officers | Returns a suggestion without saving it |
| `PUT /nights/{id}/rosters` | Officers | Saves rosters, bench and pins |
| `POST /nights/{id}/finish` | Officers | Confirms who raided and writes weekly saves |
| `GET /settings`, `PATCH /settings` | Officers | Reads or changes targets, important items, pairs and the Google Sheet link |
| `/officers`, `/activity` | Officers | See [officer links and activity log](../../008-officer-links/contracts/api.md) |
| `POST /nights/{id}/rosters/post` | Officers | See [roster posting](../../007-roster-posting/plan.md) |
| `POST /nights/post`, `/schedule`, `POST /settings/discord` | Officers | See [event setup](../../003-event-setup/contracts/api.md) |

## Rules

- Every save includes the `version` it was based on. An outdated version returns 409. The page then loads the newer rosters and lets the officer keep theirs or use the other officer's.
- Links are checked before use. The server only contacts `raid-helper.xyz`, `softres.it` and Google Sheets, and builds each address from the ID alone.
- If a refresh fails, the reply still holds the last good data, its age and which site failed.

## Google Sheet

A night is written to its own tab whenever its signups, reserves or saved rosters change, and when it is locked or finished. An unchanged night is not written again. Rows are moved instead of rewritten, so a note stays with its person. The planner's columns are locked. Notes go both ways: the side that changed wins, and if both changed, both texts are kept. Only officers receive notes. The hourly weekly raids check also does this for the next 14 days. A problem is shown to officers and never undoes the change. The Google key stays in Azure's settings, and the sheet's link is only sent to officers.

## Split reply

The request can hold the rosters on the officer's screen, so pins count before they are saved. The reply holds the suggested rosters: for each raid, its spots in groups of five, and who sits out. The page works out the notes (missing roles and buffs, contested items, open pug spots) itself, so they update with every move.
