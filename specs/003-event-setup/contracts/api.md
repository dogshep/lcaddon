# API: Event Setup and Weekly Schedule

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md). Officer calls need the officer key.

| Call | Who | What it does |
| --- | --- | --- |
| `POST /nights/post` | Officers | Creates the event, the sheet unless it is shared, and the night. The channel, start time and title identify it, so sending it twice makes one night |
| `GET /schedule` | Officers | Weekly raids, upcoming and recent postings, and the last automatic check |
| `PUT /schedule/raids/{id}` | Officers | Adds or changes a weekly raid |
| `DELETE /schedule/raids/{id}` | Officers | Removes a weekly raid. Posted nights stay |
| `POST /schedule/raids/{id}/dates/{date}` | Officers | `skip`, `unskip` or `post now` |
| `POST /schedule/run` | Schedule key or officers | Posts at most one due raid |
| `POST /settings/discord` | Officers | Reads the server, template and leader from an event link, and saves the channel |

## Rules

- `POST /schedule/run` replies only with `{ "posted": 0, "failed": 0, "more": false }`. The workflow log is public, so it holds no links, names or reasons.
- The schedule key works for that one call. The officer key is never given to GitHub.
- The server builds the Raid-Helper address from checked IDs, and sends the key to `raid-helper.xyz` only.
- If `RAID_HELPER_KEY` is missing, creating returns 409 with a plain explanation, and pasting links still works.
- Every save includes the `version` it was based on, as in the first feature.

## The Raid-Helper call

```json
{
  "leaderId": "900000000000000001",
  "templateId": "wowforever",
  "date": "1798592400",
  "time": "1798592400",
  "title": "Hyjal Summit",
  "description": "Raid page: https://example.com/night/abc",
  "advancedSettings": { "duration": 180 },
  "softres": {
    "instance": "hyjalsummit",
    "faction": "Horde",
    "resLimitPerCharacter": 2,
    "discordProtection": false,
    "hideReserves": false,
    "botBehaviour": "none"
  }
}
```

A night that shares a sheet leaves out `softres` and links the sheet in `description`. T002 confirms the exact types against the real service.
