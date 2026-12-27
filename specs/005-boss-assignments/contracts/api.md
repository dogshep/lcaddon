# API: Boss Assignments

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md). Officer calls need an officer link.

| Call | Who | What it does |
| --- | --- | --- |
| `GET /nights/{id}` | Anyone | Gains `jobs`, only with the raids whose jobs are on, and `jobsFailed` |
| `PUT /nights/{id}/jobs` | Officers | Saves one raid's jobs and people |
| `GET /jobs` | Officers | Every raid type's list, whether it is on, and its version |
| `PUT /jobs/{raid type}` | Officers | Saves a list and turns it on or off |

## `jobs` in a night

```json
{
  "raid-1": {
    "version": 1,
    "jobs": [
      {
        "id": "j3",
        "boss": "Kathris the Haunted",
        "name": "Interrupt Shriek",
        "need": "interrupt",
        "prefer": null,
        "count": 2,
        "inOrder": true,
        "mark": null,
        "tip": ""
      }
    ],
    "people": { "j3": ["person-a", null] }
  }
}
```

For officers, the night also holds the usual jobs of its raids (`jobLists`) and who had each job in the same raid's last night (`jobsBefore`).

## `PUT /nights/{id}/jobs`

Body: `{ "raidId": "raid-1", "version": 1, "jobs": [...], "people": {...} }`. The version is that raid's own, or 0 the first time, so officers can work on different raids at once.

- `409` if another officer saved this raid first, if the night is finished, or if someone new to a job is not in that raid's saved roster. Someone who had a job and left the raid may stay named.
- `400` if a job doesn't fit the limits in the [data model](../data-model.md), or someone is in one job twice.
- The reply is the updated night.

## Rules

- Both `PUT` calls are in the activity log, such as "saved the jobs in Raid 1, with 12 of 14 filled".
- Job names and tips are visible to anyone with a night's link. The form says so.
- Job text is always shown as plain text.

## For the in-game addon

The addon ([roadmap](../../../docs/roadmap.md), item 004) receives one pasted text per night with one line per fact. The shared function `jobRows` turns one raid's jobs into rows, and that feature writes them out. One row is one place in a job:

| Field | Example | Notes |
| --- | --- | --- |
| raid | 1 | The raid's number that night |
| boss | Kathris the Haunted | Empty means the whole raid |
| job | Interrupt Shriek | |
| place | 1 | Empty unless people take turns |
| mark | Moon | Empty if there is none |
| character | | The full in-game name, which 004 plans to store. Empty if the place is open |
| tip | Every cast | May be empty |

There is no backup name. A backup is the next place in a job with turns.
