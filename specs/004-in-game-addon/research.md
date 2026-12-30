# Research: In-Game Addon

Checked on 2026-12-27. "Reported" means other addon authors saw it. The first tries of our own are listed next.

## Tried in the game on 2026-12-27

Version 0.4.0 on client 16001, in a raid of three outside a dungeon, all ok:

- Every game function the raid page and the loot plan need exists.
- Pasting a night, moving people between groups, swapping two people, and two moves in a row work.
- The raid leader can make someone else the Master Looter with `SetLootMethod`, and take it back.

In a battleground, also before it starts, the game hid system messages from the addon, reported chat as
blocked, and refused an addon message with result 11, which is
[AddOnMessageLockdown](https://warcraft.wiki.gg/wiki/API:C_ChatInfo.SendAddonMessage). So loot sharing has
to keep its messages and send them again once the block is over.

## Tried in a real raid on 2026-12-29

Two copies of `/lc check` recorded Onyxia and 16 Hyjal pulls, with 36 and 20 people, and agreed:

| Question | Answer |
| --- | --- |
| Names | Everyone's first and last name was readable at all times, also in boss fights |
| Raid chat | Blocked in every boss fight. Still blocked at the moment 16 of the 17 fights ended |
| Addon messages | Refused in every boss fight. Five seconds after the end they worked 16 of 17 times, with two other copies answering |
| System messages, such as rolls | Hidden in boss fights, and once still shortly after one |
| Rolls | Readable between fights, with the full name and the range, 1 to 100 and 1 to 99 |
| Master Looter | Sees which people each item can go to |
| Trade time | In the item's tooltip, about 4 hours on fresh boss loot. The text holds codes such as `\|4hour:hrs;` |

So anything after a kill has to wait until the game allows it and try again if it is refused. Setting other
people's roles, making someone else the Master Looter and answering `!ml` worked as well.

Not tried yet: the addon handing out an item, and putting one in a trade window.

## What Gargul already does

- [Gargul's page](https://www.curseforge.com/wow/addons/gargul) lists a Group Manager that will "auto-invite and sort groups from a raid signup", and a WoW Forever build.
- Its [release notes](https://github.com/papa-smurf/Gargul/releases) describe a redesigned `/gl groups` window with a drag and drop board, saved rosters and invites, and a later fix for sorting and invites that stalled.
- Its [Patreon page](https://www.patreon.com/cw/gargul) says it reads rosters made in spreadsheets and Wowhead's raid composition tool.
- **Not known**: the exact text its import window accepts. It no longer matters, because the planner will not copy rosters into Gargul.
- For loot, [a guide](https://wowforeveraddons.com/addons/gargul) and its own page list: import reserves, roll out an item, award it, mark it for disenchanting, and automatic looting. It also has gold bid runs, wishlists and roll bonuses, which the guild has not asked for.

**Decision, changed on 2026-12-27**: the first draft used Gargul for invites and groups. Then Shep asked for our addon to handle loot like Gargul does. With loot in our addon, sending officers to Gargul only for invites would mean two addons for one raid, so the plan now does both. Gargul stays as the backup. Shep confirmed this the same day.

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
| Handing out loot | [`GiveMasterLoot`](https://warcraft.wiki.gg/wiki/API:GiveMasterLoot) exists in WoW Forever. Its interface files list Master Looter, says [a guide](https://wowforeveraddons.com/articles/raid-loot-addons-wow-forever), and Gargul and RCLootCouncil both use it there. [Another guide](https://theforeverguides.com/faq/group-loot/) found no statement from Blizzard about raids. | Warcraft Wiki, guides |
| Passing Master Looter on | The game's menu has no option for it, which players [reported as a bug](https://us.forums.blizzard.com/en/wow/t/unable-to-assign-master-looter-to-anyone/2450916). A reply there says [`C_PartyInfo.SetLootMethod(2, name)`](https://warcraft.wiki.gg/wiki/API:C_PartyInfo.SetLootMethod) works. Their example names the player who runs it, so `/lc check groups` tries it with someone else. The leader has to run it, outside a fight, with the full name. | Forum, Warcraft Wiki, Gargul's code |
| Automatic looting in Gargul | Gargul has two kinds. **Gargul Master Loot** runs on Group Loot and rolls for everyone, so everyone needs Gargul and has to accept. **PackMule** with the game's own Master Looter hands items to the people its rules name, and only the Master Looter needs Gargul. Ours works the second way. | [Gargul's code](https://github.com/papa-smurf/Gargul), read 2026-12-27 |
| Setting roles | [`UnitSetRole`](https://warcraft.wiki.gg/wiki/API:UnitSetRole) exists in WoW Forever. The leader and assistants can set others' roles, outside a fight, says [a report about Burning Crusade Classic](https://us.forums.blizzard.com/en/wow/t/classic-tbc-unitsetrole-regression-while-in-combat/2330227). The game refuses a role that the class can't do. [Another addon](https://www.curseforge.com/wow/addons/wow-forever-role-set) sets its user's own role in WoW Forever. Setting other people's works there too: Shep did it in a raid on 2026-12-29. | Warcraft Wiki, forum, CurseForge |
| Main Tank | The raid's Main Tank setting is separate from the role. The same report says addons are always blocked from setting it. The game's own [`/maintank`](https://warcraft.wiki.gg/wiki/MACRO_maintank) command can. A protected button could run it, but the game would then stop our window from opening or closing in a fight. So it stays by hand. | Forum, Warcraft Wiki |
| Posting to raid chat | [`C_ChatInfo.SendChatMessage`](https://warcraft.wiki.gg/wiki/API:C_ChatInfo.SendChatMessage) needs no key press for raid chat. The game can lock chat for addons, shown by [`InChatMessagingLockdown`](https://warcraft.wiki.gg/wiki/API:C_ChatInfo.InChatMessagingLockdown). [One addon's author](https://github.com/ninepointlabs/comms) says that holds everywhere in raids, yet Gargul posts there without checking. So we ask first, show the text to copy when it is locked, and `/lc check` reports it. [Blizzard's notes](https://warcraft.wiki.gg/wiki/Patch_12.0.0/API_changes/notes) for the version of the game that WoW Forever is built on say the lock holds only while a boss fight is on, which would leave rolls after a kill alone. `/lc check` confirms it here. | Warcraft Wiki, two addons |
| Sharing awards in Gargul | Gargul already sends each award to everyone in the raid who runs it, and their `/gl export` then includes it. It has no catch-up for someone who was offline or joined late. So until our loot page exists, a second person with Gargul is the way to cover a forgotten export, and our addon does not read Gargul's awards. | [Gargul's code](https://github.com/papa-smurf/Gargul), read 2026-12-27, not tried by the guild |
| Trading later | Fresh boss loot showed about 4 hours in our raid, so the addon reads the time from the item. A guide says 2 hours, to people who were at the kill. Blizzard has not confirmed this for WoW Forever. | [Guide](https://foreversync.app/guides/wow-forever-loot-systems) |
| Filling the trade window | An addon can open a trade and put items in the window. The wiki lists the item call as restricted, but players report it works while a trade is open, and two addons that support WoW Forever, ForeverLC and Gargul, do it. The addon leaves accepting to the player. Not tried by us yet. | [ForeverLC](https://www.curseforge.com/wow/addons/foreverlc), [item call](https://warcraft.wiki.gg/wiki/API:C_Container.UseContainerItem), [opening a trade](https://warcraft.wiki.gg/wiki/API:InitiateTrade), [players](https://eu.forums.blizzard.com/en/wow/t/api-method-for-trading/94572) |
| Reading rolls | `/roll` results arrive as a chat line. It has the full name and the range. | Tried on 2026-12-29 |
| Addon messages | 255 characters each, with a limit on how many. Used only to share loot. Each kind of message may be sent 10 times at once and then once a second. Trial accounts cannot send any. | [Warcraft Wiki](https://warcraft.wiki.gg/wiki/API_C_ChatInfo.SendAddonMessage) |

## Decisions

**Plain text, one fact per line.** The game has no guaranteed JSON reader, and plain lines are easy to
check by eye. Semicolons separate fields because WoW treats `|` as a special character. The last line
holds the line count, which catches a cut-off paste.

**Loot rules live in one file with no game calls.** Who may roll, which roll wins and what counts as a tie
are tested outside the game with made-up rolls, because a mistake there gives an item to the wrong person.

**Gargul's code is not copied.** Ours covers only what the guild uses.

**No addon libraries.** The addon needs one window, one text box and a list. The game provides those.

**Same repository, in `addon/`.** The planner writes the text and the addon reads it, so one pull
request can change both, and one sample file tests both.

**Not chosen**: a desktop program that writes the addon's saved data, because officers would have to
install it and the game reads that data only at login or reload.
