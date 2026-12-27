# Data Model: Event Setup and Weekly Schedule

This adds to the [first feature's data model](../001-raid-night-planner/data-model.md).

## Stored records

| Record | Key fields | Notes |
| --- | --- | --- |
| Weekly raid | id, title, raid type, number of raids, weekday, start time, weekday and time signups open, signup text, reserve limit, Discord sign-in, channel link, on or paused, skipped dates | All in one record. Without a channel link, the channel in Settings is used |
| Last check | time | When the automatic check last ran |
| Posting | id, state, the planned night, whether it needs a new sheet, last tried, last checked, reason | The id is the weekly raid and date, so there can only be one. For the Create button, it comes from the channel, start time and title |
| Guild settings | adds server ID, default channel ID, signup template, leader's Discord ID, site address | The page only gets the channel's link |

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
- A Tuesday or Thursday raid uses the sheet of the week's other Tuesday or Thursday night of the same raid type. Without one, or on any other day, a new sheet is made.
- If the Tuesday raid whose sheet a Thursday raid shares is on, not skipped and not posted yet, Thursday waits for it.
- One raid type can have one weekly raid per weekday.
- Raids are tied from Tuesday to Thursday by raid type and name, so weekly raids are always named Raid 1, Raid 2 and so on.
- A raid that was tried and not posted is tried again after 10 minutes at the earliest, so it cannot hold up the others.
- Deleting a posted night does not bring its signup back.
