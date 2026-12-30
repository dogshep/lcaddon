# API: Guild Home Page

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md).

| Method and path | Who | What it does |
| --- | --- | --- |
| `GET /home` | Anyone | Upcoming nights, the guild's links and its trophies |
| `PATCH /settings` | Officers | Also accepts `links`, the full list in order |
| `GET /trophies` | Officers | The trophies and their version |
| `PUT /trophies` | Officers | Saves the full list in order, with the version that was read |

`GET /settings` also returns `links`.

## Reply of `GET /home`

```json
{
  "nights": [
    {
      "id": "made-up-night",
      "title": "Hyjal Summit",
      "startTime": "2027-01-06T01:00:00.000Z",
      "eventId": "900000000000000001",
      "signedUp": 23,
      "sheets": [{ "id": "Ab12Cd34", "raids": ["Raid 1", "Raid 2"] }]
    }
  ],
  "links": [{ "name": "Warcraft Logs", "url": "https://example.com/" }],
  "trophies": [
    {
      "game": "sod",
      "title": "Example raid, fastest clear",
      "result": "45:06",
      "detail": null,
      "month": "2024-06",
      "url": null
    }
  ]
}
```

- `signedUp` leaves out absences and is null if the signups were never read. The page asks for a refresh of each night, then reads this again.
- `eventId` is null for a night without a signup, and `sheets` is empty for a night without one.
- Raids that share a sheet share one entry.

## Rules

- A link's name is 1 to 30 characters. Its address starts with `https://` and is at most 300 characters.
- There are at most 12 links. More are refused with 400.
- A trophy's game is `forever`, `sod`, `mop`, `cata`, `wrath`, `tbc` or `classic`. Its title is 1 to 80 characters and its result 1 to 20. `detail`, such as a realm rank, is up to 80 characters. `detail`, `month` and `url` can be null, and `url` follows the same rule as a link.
- There are at most 60 trophies.
- `links` is optional in `PATCH /settings`. Leaving it out keeps the saved links.
- The activity sentence names the links or trophies added, changed or removed, without their addresses.
