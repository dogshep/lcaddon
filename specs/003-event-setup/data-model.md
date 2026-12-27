# Data Model: Event Setup and Weekly Schedule

This adds to the [first feature's data model](../001-raid-night-planner/data-model.md).

## Stored records

| Record | Key fields | Notes |
| --- | --- | --- |
| Weekly raid | id, title, weekday, start time, length, raids, channel ID, signup text, role to ping, sheet choice, reserve limit, Discord sign-in, signups open (days before and time), on or paused, skipped dates | The sheet choice is "new" or "same as" another weekly raid |
| Posting | id, weekly raid, raid date, state, night ID, event ID, sheet ID, attempts, last tried, reason | The id is the weekly raid and date, so there can only be one. For the Create button, it comes from the channel, start time and title |
| Guild settings | adds server ID, default channel ID, signup template, leader's Discord ID, site address, last automatic check | The leader's ID is sent to officers only |

`RAID_HELPER_KEY` and `SCHEDULE_KEY` are Azure settings and are never stored here.

## Game data

Each raid type gains its softres.it name: `hyjalsummit`, `barrowdeeps` or `onyxia-forever`. It is left empty for a new raid that Raid-Helper cannot make a sheet for yet. Forms, targets and the schedule all read this one list.

## Posting states

`Waiting` → `Posting` → `Posted`

| State | Meaning | What happens next |
| --- | --- | --- |
| Posting | Claimed, with a call under way | Becomes Unsure if it is still here after 2 minutes |
| Unsure | Raid-Helper may have made the event | The next check looks for it before anything else |
| Failed | Certain that no event was made | Tried again at each check, with the reason shown |
| Skipped | An officer skipped this date | Nothing |
| Missed | The raid started before it could be posted | Nothing |

`Waiting` is worked out from the weekly raid and is not saved.

## Rules

- Weekday and times are Eastern. They become exact times only when a raid is posted.
- A raid is due once its signups should be open and until it starts.
- "Same as" uses the most recent posting of that weekly raid in the 6 days before. If it was skipped or paused, a new sheet is made. If it failed or is unsure, this raid waits.
- Weekly raids cannot share sheets in a circle, and both must be for the same raid type.
- Raids are tied from Tuesday to Thursday by raid type and name. A weekly raid's raid names must be unique within the night, and a weekly raid that shares a sheet must use the same names (Raid 1, Raid 2) as the one it follows.
