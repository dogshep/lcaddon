# Research: In-Game Addon

Checked on 2026-12-27. "Reported" means other addon authors saw it. Nothing here has been tried by us in the game yet.

## What Gargul already does

- [Gargul's page](https://www.curseforge.com/wow/addons/gargul) lists a Group Manager that will "auto-invite and sort groups from a raid signup", and a WoW Forever build.
- Its [release notes](https://github.com/papa-smurf/Gargul/releases) describe a redesigned `/gl groups` window with a drag and drop board, saved rosters and invites, and a later fix for sorting and invites that stalled.
- Its [Patreon page](https://www.patreon.com/cw/gargul) says it reads rosters made in spreadsheets and Wowhead's raid composition tool.
- **Not known**: the exact text its import window accepts, and whether it handles WoW Forever's last names. T001 settles both before anything is built on it.

**Decision**: use Gargul for invites and groups first. This follows the constitution's "Simple First" and "Keep the Tools People Know".

## Other addons looked at

| Addon | What it has | Why not |
| --- | --- | --- |
| [Raidify](https://www.curseforge.com/wow/addons/raidify) (MIT) | Paste import, invites, sorting, assignments, and a WoW Forever file | Its import comes from its own website |
| [Raid Roster](https://www.curseforge.com/wow/addons/raid-roster) (MIT) | Invites missing people and arranges groups in WoW Forever | No import mentioned |
| [Forever Roster](https://www.curseforge.com/wow/addons/forever-roster) (MIT) | Paste import, invites, sorting | Tied to its own website |
| [Raid Helper Bridge](https://www.curseforge.com/wow/addons/raid-helper-bridge) | Raid-Helper import, invites, sorting | Burning Crusade Classic only, and needs its own web app |

None reads our planner. They do show that all of this is possible in WoW Forever.

## What the game allows

| Topic | Finding | Source |
| --- | --- | --- |
| Inviting | `C_PartyInfo.InviteUnit("First Last")`, with a space, works from a click, a timer or an event. Tested by its author on client 1.60.1.71346 with two invites in a row. | [Reported](https://github.com/robpaolella/bureaucracy-forever-addon/issues/195) |
| Becoming a raid | `C_PartyInfo.ConvertToRaid()` works, and the game reports a raid 0.3 to 0.4 seconds later | Same report |
| Who can invite | Only the leader sends real invites. An assistant's invite is a suggestion. | Same report |
| Side effect | Inviting while not in a group resets loot to Group Loot | Same report |
| Unclear replies | "Cannot find player" covers both offline and misspelled. An unanswered invite reads as declined after about a minute. | Same report |
| Moving groups | [`SetRaidSubgroup`](https://warcraft.wiki.gg/wiki/API:SetRaidSubgroup) exists in WoW Forever. It is blocked in combat, and the target group must have room. A full group needs a swap. | Warcraft Wiki |
| Names | `UnitName("player")` gives the first name only. `GetRaidRosterInfo` gives "First Last". | [Reported](https://github.com/robpaolella/bureaucracy-forever-addon/issues/196) |
| Realm names | Blank since a November hotfix, so nothing may depend on them | [API changes](https://warcraft.wiki.gg/wiki/Patch_1.60.1/API_changes) |
| Hidden combat values | Some values cannot be compared by addons, checked with `issecretvalue`. Reports cover health, threat and combo points. We need none of those, but the test build checks roster names in combat. | [Addon guide](https://wowforeveraddons.com/articles/wow-forever-addon-api) |
| Version number | `16001` for 1.60.1. The wiki now lists 1.60.2, so the number must be read in the game with `/dump select(4, GetBuildInfo())`. | [Guide](https://wowforeverguides.com/addons/patterns), Warcraft Wiki |
| Addon messages | 255 characters each, with a limit on how many. Not used, since each officer pastes. | [Warcraft Wiki](https://warcraft.wiki.gg/wiki/API_C_ChatInfo.SendAddonMessage) |

## Decisions

**Plain text, one fact per line.** The game has no guaranteed JSON reader, and plain lines are easy to
check by eye. Semicolons separate fields because WoW treats `|` as a special character. The last line
holds the line count, which catches a cut-off paste.

**No addon libraries.** The addon needs one window, one text box and a list. The game provides those.

**Same repository, in `addon/`.** The planner writes the text and the addon reads it, so one pull
request can change both, and one sample file tests both.

**Not chosen**: a desktop program that writes the addon's saved data, because officers would have to
install it and the game reads that data only at login or reload.
