# API: Loot History

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md).

| Call | Who | What it does |
| --- | --- | --- |
| `PUT /nights/{id}/loot` | Officers | Saves the night's whole list of awards, checked against the version it started from. An empty list means no loot |
| `GET /loot` | Everyone | Every award, for the Loot page. Night ids are only sent to officers |
| `PUT /characters` | Officers | Shared with 004 |

`GET /nights/{id}` also returns `loot` to everyone: the night's awards and version, or null if none were entered.

## Pasted exports

The browser reads the export and shows the check. Only the chosen awards are sent, never the pasted text. The server checks every field again and works out `reserved` itself. It accepts a `raidId` only if the winner is on that raid's roster. Any of the night's raids is accepted for a pug, a stand-in on no roster or a disenchanted item.

**Award history** (`/gl export`), with or without the first line, which may repeat. All names are made up:

```text
dateTime,character,itemID,offspec,id
2027-01-05,Moro Ashfall,278932,0,1234567890
2027-01-05,_disenchanted,278992,0,1234567891
```

- `id` can have 23 digits. It is not used, and is never read as a number.
- `dateTime` is `YYYY-MM-DD`, with or without a time.
- Lines without five columns are ignored and counted. Lines with five that don't fit are shown as unread.

**softres.it result**: base64, then zlib, then JSON:

```json
{
  "ID": "abc123",
  "data": [
    { "itemID": 278932, "awardedTo": "Moro Ashfall", "awardedBy": "Dana Reed", "timestamp": 1799200000, "received": true, "rolls": [] }
  ]
}
```

- `rolls`, `awardedBy` and `received` are not kept.
- If `ID` is not one of the night's sheets, the page says which sheet it is for and saves nothing.

**The guild's own addon**, once 004 has loot handling. Its text starts with `LASTCALL-LOOT;1`, and 004 defines the format in `specs/004-in-game-addon/contracts/loot-text.md`.

- A missing or wrong `end` line means the paste was cut off, so it is refused. Unknown kinds of line are skipped.
- Awards are told apart by their id, not by counting.
- An `undone` line removes that award if it was saved before. The check shows it first.
- If the text names another night, the page says which and saves nothing. If it names none, the times decide.

## Which awards belong to the night

- With a time: from 2 hours before the first raid until 10 hours after the last one starts, or until another night starts.
- With only a date: the night's Eastern date is selected. The day after is shown, not selected.
