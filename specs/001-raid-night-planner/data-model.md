# Data Model: Raid Night Planner

## Stored records

Each row is one kind of record, as named in `api/src/storage/store.ts`.

| Record | Kept for | What it holds |
| --- | --- | --- |
| `night` | Each night | Title, start time, event ID, status, who raided, and its raids: type, name, size, start time, sheet ID and targets. The id is random, so a page link can't be guessed. The name ties Tuesday's Raid 1 to Thursday's Raid 1 |
| `signups` | Each night | People copied from Raid-Helper, people added by hand, what officers corrected, and when it was last read |
| `rosters` | Each night | Who is in which spot, pins, who sits out, and the signups and reserves as they were when the night was locked or finished |
| `notes` | Each night | Officer notes by person, and what the Google Sheet showed last |
| `tab` | Each night | How the night's tab in the Google Sheet is doing |
| `sheet` | Each softres.it sheet | Its reserves, refresh time and source (auto or pasted). Several raids and nights can share it |
| `saves` | Each reset week | Who raided, with class, raid type and raid name. Written when officers confirm who raided |
| `matches` | The guild | Signup and reserve character pairs, saved the first time an officer makes one |
| `unlisted` | The guild | People not to list as missing, each with the night it starts from ([019](../019-missing-signups/spec.md)) |
| `settings` | The guild | Officer link hash, the secret that player codes are made with, important items, pair rules, targets and the Google Sheet's ID |

A person's id is a one-way code made from the Discord user ID, which is never stored. People added by hand get a code made from their name.

Later features add `posting` and `schedule` ([event setup](../003-event-setup/data-model.md)), `roster-post` ([roster posting](../007-roster-posting/plan.md)), and `officers` and `activity` ([officer links](../008-officer-links/data-model.md)).

## Game data (files in the repository)

- **Raid types**: name, size, bosses, and default tank, healer and buff targets.
- **Classes and specs**: role, Raid-Helper spec name, softres.it class name.
- **Buffs**: name, which specs bring it, and whether it is needed.

Default targets are 2 to 3 tanks and 4 to 5 healers for 20 players. Barrow Deeps starts at 2 tanks and 2 healers. Onyxia's Lair starts at a minimum of 2 tanks and 3 healers. Officers can change all of them.

## Rules

- A character is in at most one roster slot at a time. A player is in at most one raid at any given time.
- Reset weeks start Tuesday at 7 AM Pacific.
- A character with a weekly save can only be placed in the raid of that type with the same name.
- Raid size is fixed. Open spots across raids of the same split differ by at most one, unless weekly saves or pins make that impossible.
- Late signups can be placed and are marked. Tentative signups fill gaps only. Bench and Absence are not placed.

## Night status

`Open` → `Locked` → `Finished`

- An officer can unlock a locked night, or reopen a finished one, which removes its weekly saves.
- Changes in Raid-Helper after locking add flags and never move anyone.
- Finishing a night asks officers to confirm who raided, then writes the weekly saves.

## Storage layout

Records are grouped by kind in Azure Table Storage. A night's details, signups and rosters are separate records, so a refresh never clashes with an officer's roster edit. Every save sends the version it was based on, and an older version is refused.
