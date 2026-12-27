# API: Boss Assignments

This adds to the [first feature's API](../../001-raid-night-planner/contracts/api.md). Officer calls need an officer link.

| Call | Who | What it does |
| --- | --- | --- |
| `GET /nights/{id}` | Anyone | Gains `assignments`, only with the raids whose jobs are on |
| `PUT /nights/{id}/assignments` | Officers | Saves one raid's jobs and people |
| `GET /jobs` | Officers | Every raid type's list, whether it is on, and its version |
| `PUT /jobs/{raid type}` | Officers | Saves a list and turns it on or off |

## `assignments` in a night

```json
{
  "version": "W/\"1\"",
  "raids": {
    "raid-1": {
      "jobs": [
        {
          "id": "j3",
          "boss": "Kathris the Haunted",
          "name": "Interrupt Shriek",
          "need": "interrupt",
          "count": 2,
          "inOrder": true
        }
      ],
      "people": { "j3": ["person-a", null] }
    }
  }
}
```

It is `null` when no raid of the night has its jobs on. For officers, the night also holds the current job lists of its raids and who had each job in the same raid's last night.

## `PUT /nights/{id}/assignments`

Body: `{ "version": "...", "raidId": "raid-1", "jobs": [...], "people": {...} }`

- `409` if another officer saved first, if the night is finished, or if someone is no longer in that raid's saved roster. The message names them.
- `400` if a job doesn't fit the limits in the [data model](../data-model.md).
- The reply is the updated night.

## Rules

- Both `PUT` calls are in the activity log, such as "changed the jobs in Raid 1: 2 filled, 1 cleared".
- Job names and tips are visible to anyone with a night's link. The form says so.
- Job text is always shown as plain text.

## For the in-game addon

The addon ([roadmap](../../../docs/roadmap.md), item 004) receives one pasted text per night with one line per fact. A shared function turns one raid's jobs into rows, and that feature writes them out. One row is one place in a job:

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
