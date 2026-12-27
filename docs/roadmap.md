# Roadmap

Each feature gets its own spec, plan and task list before any code. The order can change.

| # | Feature | What it adds | Status |
| --- | --- | --- | --- |
| 001 | [Raid night planner](../specs/001-raid-night-planner/spec.md) | One page per raid night, imports, splits, officer edits, history and export | Spec in review |
| 002 | Loot history | Records who won what from Gargul, and lets later splits use it | Not started |
| 003 | Event setup and posting | Creates Raid-Helper events and softres.it sheets, and posts final rosters to Discord | Not started |
| 004 | In-game addon | Brings rosters into the game and helps with invites and groups | Not started |
| 005 | Boss assignments | Fills jobs such as who sheeps which target, for raids that need them | Not started |
| 006 | Discord login | Optional login for officers in place of the private link | Not started |

## Known unknowns

- **softres.it reading:** its raid pages offer CSV and Gargul exports, but no public documentation for automatic reading or sheet creation was found. This needs a test with a real sheet.
- **Raid-Helper:** [its API](https://raid-helper.xyz/documentation/api) returns a single event without a key. Creating events needs the server's key. Premium is listed as required only for instant push updates, so 001 does not need it.
- **Gargul:** [it has a WoW Forever build and imports softres.it reserves](https://www.curseforge.com/wow/addons/gargul). How to export its award history in WoW Forever still needs checking.
