# API: Loot History

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md).

| Call | Who | What it does |
| --- | --- | --- |
| `PUT /nights/{id}/loot` | Officers | Saves the night's whole list of awards, checked against the version it started from. An empty list means no loot |
| `GET /loot` | Officers | Every award, plus current waiting weeks, for the Loot page |
| `PUT /characters` | Officers | Shared with 004 |

`GET /nights/{id}` also returns:

- `loot`: the night's awards and version, or null if none were entered. For everyone.
- `officer.waiting`: waiting weeks for the items reserved this night. For officers.

## Pasted exports

The browser reads the export and shows the check. Only the chosen awards are sent, never the pasted text. The server checks every field again and works out `raidId` and `reserved` itself.

**Award history** (`/gl export`), with or without the first line, which may repeat. All names are made up:

```text
dateTime,character,itemID,offspec,id
2027-01-05,Moro Ashfall,278932,0,1234567890
2027-01-05,_disenchanted,278992,0,1234567891
```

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

## Which awards belong to the night

- With a time: from 2 hours before the first raid until 10 hours after the last one starts, or until another night starts.
- With only a date: the night's Eastern date is selected. The day after is shown, not selected.
