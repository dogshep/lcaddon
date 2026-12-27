# API: Guild Home Page

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md).

| Method and path | Who | What it does |
| --- | --- | --- |
| `GET /home` | Anyone | Upcoming nights and the guild's links |
| `PATCH /settings` | Officers | Also accepts `links`, the full list in order |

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
      "sheets": [{ "id": "Ab12Cd34", "raids": ["Raid 1", "Raid 2"] }]
    }
  ],
  "links": [{ "name": "Warcraft Logs", "url": "https://example.com/" }]
}
```

- `eventId` is null for a night without a signup, and `sheets` is empty for a night without one.
- Raids that share a sheet share one entry.

## Rules

- A link's name is 1 to 30 characters. Its address starts with `https://` and is at most 300 characters.
- There are at most 12 links. More are refused with 400.
- `links` is optional in `PATCH /settings`. Leaving it out keeps the saved links.
- The activity sentence names the links added, changed or removed, without their addresses.
