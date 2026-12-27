# Data Model: Loot History

This adds to the [first feature's data model](../001-raid-night-planner/data-model.md).

| Record | Key fields | Notes |
| --- | --- | --- |
| Night's loot (`loot`, one per night) | awards, when it was last saved | An empty list means "no loot", and no record means "not entered yet" |
| Characters (`characters`, key `guild`) | signup id to in-game name | Shared with 004. Whichever feature is built first builds it |
| Raid items (in the code) | item number, name, raid | Game data, updated when a new raid arrives |

## Award

| Field | Meaning |
| --- | --- |
| `id` | Made by the tool, so one award can be corrected |
| `itemId`, `item` | Number and name. The name is empty if unknown |
| `character` | As Gargul wrote it, without the realm. Empty if disenchanted |
| `personId` | The one-way code used for signups, or null for a pug |
| `raidId` | The raid it dropped in, or null. See below |
| `at` | A date, or a date and time if the export has one |
| `reserved` | Whether the winner had reserved the item on that raid's sheet |
| `offspec` | Yes, no, or null if the export doesn't say |
| `sourceId` | The award's id from the guild's own addon, or null |
| `source` | `gargul`, `addon` for the guild's own addon (004), or `hand` |

## Matching a winner

1. A character on this night's softres.it sheets or in Characters.
2. The same character on an award an officer matched earlier.
3. A signup with exactly that name.
4. Otherwise the officer picks, or leaves it as a pug.

If a step finds two people, the officer picks. Names ignore capitals and extra spaces. A winner's first and last name is saved in Characters only if that person has none, so an alt never replaces a main.

## Finding the raid

One evening can hold Onyxia and two Hyjal Summit groups, and one person can win something in two of them.

1. Keep the raids whose roster has the winner. For a pug, a stand-in or a disenchanted item, keep them all.
2. If more than one is left, keep those the item drops in, from the raid's item list or its softres.it sheet.
3. If that doesn't leave exactly one, the officer picks.

The same steps decide between two nights on one date.

## Rules

- At most 300 awards a night and 1 MB of pasted text, also after unpacking.
- Saving needs the version the officer started from, so two officers can't overwrite each other.
- Deleting a night deletes its loot.
