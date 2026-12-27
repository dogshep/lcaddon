# Roadmap

Each feature gets its own spec, plan and task list before any code. The order can change.

| # | Feature | What it adds | Status |
| --- | --- | --- | --- |
| 001 | [Raid night planner](../specs/001-raid-night-planner/spec.md) | One page per raid night, imports, splits, officer edits, history and export | Online, with real-raid checks left |
| 002 | Loot history | Records who won what from Gargul, and lets later splits use it | Not started |
| 003 | [Event setup and weekly schedule](../specs/003-event-setup/spec.md) | Creates Raid-Helper events and softres.it sheets with one button, then every week on its own | One-button setup built, waiting for a test with the real key. Weekly schedule is next |
| 004 | In-game addon | Brings rosters into the game and helps with invites and groups | Not started |
| 005 | Boss assignments | Fills jobs such as who sheeps which target, for raids that need them | Not started |
| 006 | Discord login | Optional login for officers in place of the private link | Not started |
| 007 | Roster posting | Posts final rosters to Discord | Not started |

## Known unknowns

- **softres.it reading:** tested on 2026-12-26 with a real Hyjal Summit sheet. Its CSV and Gargul exports loaded without a login, with item, boss, character, class, spec and usually a Discord user. The exports are not publicly documented, so they could change. Pasting an export stays as the backup.
- **softres.it creation:** Raid-Helper's documented API can make the sheet together with the event, and it supports all three WoW Forever raids. This still needs a test with the server's key. See [the research](../specs/003-event-setup/research.md).
- **Raid-Helper:** [its API](https://raid-helper.xyz/documentation/api) returns a single event without a key. Tested on 2026-12-26 with a real WoW Forever event: it loaded without a key, with both signups' names, specs and Discord users. Its WoW Forever template groups people as Tank, Melee, Ranged or Healer, so the tool must work out the class from the spec. Creating events needs the server's key. Premium is listed as required only for instant push updates, so 001 does not need it.
- **Gargul:** [it has a WoW Forever build and imports softres.it reserves](https://www.curseforge.com/wow/addons/gargul). How to export its award history in WoW Forever still needs checking.
