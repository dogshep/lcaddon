# Roadmap

Each feature gets its own spec, plan and task list before any code. The order can change.

| # | Feature | What it adds | Status |
| --- | --- | --- | --- |
| 001 | [Raid night planner](../specs/001-raid-night-planner/spec.md) | One page per raid night, imports, splits, officer edits, history and export | Online, with real-raid checks left |
| 002 | [Loot history](../specs/002-loot-history/spec.md) | Records who won what from Gargul | Built. Needs its first check after a real raid |
| 003 | [Event setup and weekly schedule](../specs/003-event-setup/spec.md) | Creates Raid-Helper events and softres.it sheets with one button, then every week on its own | One-button setup online. Weekly schedule built, waiting for its first real week |
| 004 | [In-game addon](../specs/004-in-game-addon/spec.md) | Brings rosters into the game, helps with invites and groups, and hands out loot | Built: raid page, loot and boss jobs. The raid page and choosing the Master Looter worked in a real raid. Loot needs its first real raid night |
| 005 | [Boss assignments](../specs/005-boss-assignments/spec.md) | Fills jobs such as who sheeps which target, for raids that need them | Built, and off until a raid needs it. Jobs are posted with the rosters |
| 006 | Discord login | Optional login for officers in place of their private links | Planned in a draft pull request and shelved, because officer links do the job |
| 007 | [Roster posting](../specs/007-roster-posting/spec.md) | Posts saved rosters under the night's signup in Discord | Built and posting to Discord |
| 008 | [Officer links and activity log](../specs/008-officer-links/spec.md) | Gives each officer their own link and shows who changed what | Built. Each officer still has to get their own link |
| 009 | [Guild home page](../specs/009-guild-home/spec.md) | Opens the site on a page for the whole guild, with upcoming raids, links and a trophy case. The raid tools move to their own page | Built. An officer still has to add the links and trophies |
| 010 | [Backup tanks and healers](../specs/010-backup-roles/spec.md) | Remembers who can also tank or heal, and suggests who could switch when a raid is short | Built. Officers still have to mark who can tank or heal |
| 011 | [Armory links](../specs/011-armory-links/spec.md) | Opens a person's WoW Forever armory from their name | Built. Needs a look with real names |
| 012 | [Soft reserves table](../specs/012-reserves-table/spec.md) | One table of every reserved item, split by raid, that can be searched and sorted | Built. Needs its first check with a changing sheet |
| 013 | [Last rosters](../specs/013-last-rosters/spec.md) | Shows the last two nights' rosters, as the Discord picture, above the ones being planned | Built. Needs its first check on a night that has an earlier one |
| 014 | [Shorter raid page](../specs/014-raid-page-layout/spec.md) | Keeps rosters in view, with one box below that switches between reserves, signups, boss jobs and loot | Parts 1 and 2 of 3 built. The last part moved to 016 |
| 015 | [Anchors](../specs/015-anchors/spec.md) | Spreads the people who help carry a raid evenly when a night is split. Only officers see who they are | Built. Officers still have to choose the anchors |
| 016 | [A raid page that stays still](../specs/016-still-raid-page/spec.md) | Rosters on the left and one list on the right, with nothing that moves. Tabs on a phone | Built |
| 017 | [Attendance](../specs/017-attendance/spec.md) | Shows officers who raided, was benched or was absent on each night | Built. Filling it in from the addon needs its first real raid |
| 018 | [Tidier raid tools and settings](../specs/018-raid-tools-pages/spec.md) | Puts raid nights first, the same menu on every officer page, and Settings in tabs | Built |
| 019 | [Missing signups](../specs/019-missing-signups/spec.md) | Shows officers which regulars haven't signed up and who has no reserves, with a message to copy that tags them. Attendance gets a list of everyone who ever raided | Built. Needs its first night after a finished raid, and a first real ping |
| 020 | [Consume check](../specs/020-consume-check/spec.md) | Reads a raid's Warcraft Logs report and shows everyone who was missing flasks, food and other consumes, by Wowhead's list for each spec | Built. Reads Warcraft Logs reports and combat log files. The addon also shows who isn't ready at a ready check, which has not been tried in a raid yet |
| 021 | [Record loot only](../specs/021-loot-only/spec.md) | Records loot from a raid nobody planned, such as a pug Onyxia, without a raid night | Built. Needs its first real use |
| 022 | [Loot names, icons and rolls](../specs/022-loot-details/spec.md) | Shows each item's name and icon from Wowhead, and whether it was won with an MS or OS roll | Built. Needs its first real Detailed export |
| 023 | [Switch loot rules after posting](../specs/023-switch-loot-rules/spec.md) | Changes a posted night between soft reserves and MS > OS, on the page and in Discord | Built. Needs a try on a test night before a real one |
| 024 | [More people in 10-player raids](../specs/024-week-of-10s/spec.md) | Splits a night with the week's other nights in mind, so people who can only come once get their spot | Built. Needs its first week with two real 10-player nights |
| 025 | [Raid VODs](../specs/025-raid-vods/spec.md) | Keeps YouTube links of a raid with the raid. Only officers see them | Built. Needs its first real VOD |
| 026 | [Raid reviewer role](../specs/026-raid-reviewer/spec.md) | A view-only link for people who review raids and watch VODs | Built. Needs its first real reviewer |
| 027 | [10-player signups without a spot](../specs/027-ten-man-waiting/spec.md) | Lists who signed up for a 10-player raid this week and has no spot in any, and says whether they could fill one more | Built. Needs its first week with real 10-player signups |
| 028 | [Sunday signup reminder](../specs/028-signup-reminders/spec.md) | Our Discord bot DMs people in the raider role who have not answered the Tuesday or Thursday signup | Built. Needs the bot set up, and its first Sunday |
| 029 | [Excused absences](../specs/029-excused-absences/spec.md) | Officers mark an absence excused, with a private reason if they like. It doesn't count against attendance | Built. Needs its first real use |
| 030 | [Discord names](../specs/030-discord-names/spec.md) | An officer page that matches everyone in the planner to their Discord name | Built. Needs an officer to go through the list once |

## Known unknowns

- **softres.it reading:** tested on 2026-12-26 with a real Hyjal Summit sheet. Its CSV and Gargul exports loaded without a login, with item, boss, character, class, spec and usually a Discord user. The exports are not publicly documented, so they could change. Pasting an export stays as the backup.
- **softres.it creation:** Raid-Helper's documented API can make the sheet together with the event, and it supports all three WoW Forever raids. Tested with real posts on 2026-12-27. See [the research](../specs/003-event-setup/research.md).
- **Raid-Helper:** [its API](https://raid-helper.xyz/documentation/api) returns a single event without a key. Tested on 2026-12-26 with a real WoW Forever event: it loaded without a key, with both signups' names, specs and Discord users. Its WoW Forever template groups people as Tank, Melee, Ranged or Healer, so the tool must work out the class from the spec. Creating events needs the server's key. Premium is listed as required only for instant push updates, so 001 does not need it.
- **Gargul:** [it has a WoW Forever build and imports softres.it reserves](https://www.curseforge.com/wow/addons/gargul). Its award history can be copied with `/gl export`, and the plan was checked against a real export from the guild. See [the research](../specs/002-loot-history/research.md).
