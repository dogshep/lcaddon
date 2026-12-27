# Roadmap

Each feature gets its own spec, plan and task list before any code. The order can change.

| # | Feature | What it adds | Status |
| --- | --- | --- | --- |
| 001 | [Raid night planner](../specs/001-raid-night-planner/spec.md) | One page per raid night, imports, splits, officer edits, history and export | Online, with real-raid checks left |
| 002 | Loot history | Records who won what from Gargul, and lets later splits use it | Not started |
| 003 | Event setup and posting | Creates Raid-Helper events and softres.it sheets, and posts final rosters to Discord | Not started |
| 004 | In-game addon | Brings rosters into the game and helps with invites and groups | Not started |
| 005 | Boss assignments | Fills jobs such as who sheeps which target, for raids that need them | Not started |
| 006 | Discord login | Optional login for officers in place of the private link | Not started |

## Known unknowns

- **softres.it reading:** tested on 2026-12-26 with a real Hyjal Summit sheet. Its CSV and Gargul exports loaded without a login, with item, boss, character, class, spec and usually a Discord user. The exports are not publicly documented, so they could change. Pasting an export stays as the backup.
- **softres.it creation:** Raid-Helper's own event form has softres settings for faction, raids and reserve limit, and an event can carry its sheet's ID. Creating the event there may create the sheet too, and one event link may be enough for an import. This needs a test with a real event.
- **Raid-Helper:** [its API](https://raid-helper.xyz/documentation/api) returns a single event without a key. Tested on 2026-12-26 with a real WoW Forever event: it loaded without a key, with both signups' names, specs and Discord users. Its WoW Forever template groups people as Tank, Melee, Ranged or Healer, so the tool must work out the class from the spec. Creating events needs the server's key. Premium is listed as required only for instant push updates, so 001 does not need it.
- **Gargul:** [it has a WoW Forever build and imports softres.it reserves](https://www.curseforge.com/wow/addons/gargul). How to export its award history in WoW Forever still needs checking.
