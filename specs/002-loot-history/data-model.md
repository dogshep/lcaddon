# Data Model: Loot History

This adds to the [first feature's data model](../001-raid-night-planner/data-model.md).

| Record | Key fields | Notes |
| --- | --- | --- |
| Night's loot (`loot`, one per night) | awards, reserves that count toward waiting, when it was last saved | An empty list means "no loot", and no record means "not entered yet" |
| Characters (`characters`, key `guild`) | signup id to in-game name | Shared with 004. Whichever feature is built first builds it |
| Raid items (in the code) | item number, name, raid | Game data, updated when a new raid arrives |

## Award

| Field | Meaning |
| --- | --- |
| `id` | Made by the tool, so one award can be corrected |
| `itemId`, `item` | Number and name. The name is empty if unknown |
| `character` | As Gargul wrote it, without the realm. Empty if disenchanted |
| `personId` | The one-way code used for signups, or null for a pug |
| `raidId` | The raid whose roster has the winner, or null |
| `at` | A date, or a date and time if the export has one |
| `reserved` | Whether the winner had reserved the item on that raid's sheet |
| `offspec` | Yes, no, or null if the export doesn't say |
| `source` | `gargul`, `addon` for the guild's own addon (004), or `hand` |

## Reserves kept with the loot

For each finished raid: its softres.it sheet, and for each person who raided, the item numbers they reserved. It is rebuilt when loot is saved or the night is finished, and emptied when the night is reopened. This lets waiting be counted from one kind of record.

## Matching a winner

1. A character on this night's softres.it sheets or in Characters.
2. The same character on an award an officer matched earlier.
3. A signup with exactly that name.
4. Otherwise the officer picks, or leaves it as a pug.

If a step finds two people, the officer picks. Names ignore capitals and extra spaces. A picked name is saved in Characters only if that person has none, so an alt never replaces a main.

## Counting waiting

For one person and one item, going back from the newest week:

1. Group finished nights by week and softres.it sheet, because Tuesday and Thursday share one. Each group counts at most once.
2. Skip a group if the person did not raid in it or had not reserved the item.
3. Skip a group if a night the person raided in has no loot entered.
4. Stop at the first group in which they won the item. Otherwise add one.

Alts are their own signup, so a main and an alt wait separately.

## How a split uses it

Today, each pair of people in one raid who want the same item adds 1 to the loot part of the score, or 3 for loot to spread first. The new cost of a pair is:

`base × (4 + the longer wait of the two, at most 4) ÷ 4`

- Any item costs between 1 and 2, and loot to spread first between 3 and 6, so the second always matters more.
- With no history the cost is what it is today.
- A reserve already won on the same sheet is left out.
- The loot part keeps its place in the score, after roles, buffs and even roles.

## Rules

- At most 300 awards a night and 1 MB of pasted text, also after unpacking.
- Saving needs the version the officer started from, so two officers can't overwrite each other.
- Deleting a night deletes its loot.
