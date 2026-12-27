# Data Model: Raid Night Planner

## Stored records

| Record | Key fields | Notes |
| --- | --- | --- |
| Night | id, title, start time, event ID, event refresh time, status | The id is random, so a page link can't be guessed |
| Raid | id, night, raid type, size, start time, week group, sheet ID, targets | Week group ties Tuesday's Raid 1 to Thursday's Raid 1 |
| Signup | night, player, display name, class, spec, role, status, order | Copied from Raid-Helper, or added by an officer |
| Sheet | softres.it ID, raids covered, refresh time, source (auto or pasted) | Shared by several raids and nights |
| Reserve | sheet, character, item, player if known | At most 2 per character unless the sheet says otherwise |
| Roster slot | raid, group 1 to 8, position, character, role, pinned | No character means an open pug spot |
| Bench | night, character, reason | |
| Player | id, Discord user ID if known, main character | Discord IDs never leave the server |
| Character | id, player, name, class, spec, role, main or alt | |
| Match | signup player, reserve character | Saved the first time an officer makes it |
| Weekly save | reset week, character, week group | Written when officers confirm who raided |
| Pair rule | two players, together or apart | Optional |
| Guild settings | officer link hash, time zone, important items, default targets | One record |

## Game data (files in the repository)

- **Raid types**: name, size, bosses, and default tank, healer and buff targets.
- **Classes and specs**: role, Raid-Helper spec name, softres.it class name.
- **Buffs**: name, which specs bring it, and whether it is needed.

Default targets are 2 to 3 tanks and 4 to 5 healers for 20 players. Targets for 10 and 40 players start empty, and officers must fill them in before a split.

## Rules

- A character is in at most one roster slot at a time. A player is in at most one raid at any given time.
- Reset weeks start Tuesday at 7 AM Pacific.
- A character with a weekly save can only be placed in that week group.
- Raid size is fixed. Open spots across raids of the same split differ by at most one, unless weekly saves or pins make that impossible.
- Late signups can be placed and are marked. Tentative signups fill gaps only. Bench and Absence are not placed.

## Night status

`Draft` → `Suggested` → `Locked` → `Finished`

- An officer can unlock a locked night.
- Changes in Raid-Helper after locking add flags and never move anyone.
- Finishing a night asks officers to confirm who raided, then writes the weekly saves.

## Storage layout

Each night is one partition in Azure Table Storage, with separate records for its details, signups and rosters. Sheets, players, weekly saves and settings have their own partitions. Every save sends the version it was based on, and an older version is refused.
