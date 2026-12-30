# Implementation Plan: In-Game Addon

**Branch**: `004-in-game-addon` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

The planner learns in-game names and copies a night, reserves included, as text. The Last Call addon
reads it, shows who is missing, invites and sorts, hands out loot, and copies the awards back for loot
history. See [research](./research.md) for what was checked and what still needs a test in the game.

## Releases

| Release | What officers get | Needs |
| --- | --- | --- |
| 1 | Paste, who is missing, invite, sort | Nothing else |
| 2 | Loot, and copying awards to the planner | Release 1. 002 to read the awards |
| 3 | Boss assignments | Release 1 and 005 |

## Technical Context

**Language/Version**: TypeScript on Node.js 22 for the planner, as today. Lua 5.1 for the addon, which is what the game runs.

**Primary Dependencies**: none added, in the planner or the addon

**Storage**: one new record in Azure Table Storage, and the addon's saved variables ([data model](./data-model.md))

**Testing**: Vitest and Playwright for the planner. Plain Lua 5.1 tests and `luacheck` for the addon, run by the same GitHub checks. Tests outside the game prove the reading, the lists and the loot rules, not the game's own behavior, so each release also has [checks in the game](./quickstart.md).

**Target Platform**: WoW Forever, Horde, Normal realm

**Project Type**: web application plus a game addon

**Performance Goals**: reading a 40-player paste causes no visible pause, and lists update within a second

**Constraints**: no web access from the game, no group moves in combat, no names or keys in the public repository

**Scale/Scope**: a handful of officers, one night at a time, up to 40 people and about 100 reserves

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One paste, and one window with a page each for Raid, Loot and Jobs. |
| II. Keep the Tools People Know | **Needs the change in this pull request.** It said the tool must not replace Gargul. Shep asked for loot handling, so officers may now use our addon instead. Raiders still just type `/roll`. |
| III. No Accounts for Raiders | Pass. Raiders need nothing. |
| IV. Officers Decide | Pass. Nothing is invited, moved, posted or awarded without a press. |
| V. Raid Night Must Not Break | Pass. Gargul stays installed as the backup, and a broken paste never replaces a good one. |
| VI. Public Code, Private Guild Data | Pass. Names travel only through the officer's clipboard. Samples are made up. |
| VII. Game Content Is Data | Pass. Raids, sizes, reserves and jobs come from the paste, and item names from the game. |

## How it works

1. **Names**: `shared/src/characters.ts` picks each person's name. The night page lists anyone without one above the copy button, with a box to type it.
2. **Night text**: `shared/src/night-text.ts` writes the [night text](./contracts/night-text.md). The planner reads softres.it again just before copying.
3. **Reading**: `NightText.lua` turns the paste into a table, or an error in plain words.
4. **Comparing**: `Compare.lua` takes the chosen raid and the people in the group and returns who is missing, extra or misplaced.
5. **Inviting**: one invite every half second, pausing at five people until the game reports a raid. Someone counts as in only when they appear in the group, because the game's replies are unclear. Only the leader can invite, so the button says so for everyone else.
6. **Sorting**: `Groups.lua` works out the moves first and uses a swap when a group is full. One move at a time, each confirmed by the game. It stops when combat starts and offers to continue after.
   **Roles** work the same way: `Roles.lua` compares each person's planned role with the one the game shows and returns the next change, and `Actions.lua` makes one change at a time and waits for the game to show it. The window remembers the last role it set for each person in that night. A different role now means someone changed it, so it is left alone. The paste already holds everyone's role, so the planner needs no change.
   **`!ml`** needs no messages between copies. Each copy waits a different short time, the leader's first and then by place in the raid. It stays silent if another copy's answer appears in chat meanwhile. It asks `chatBlocked()` before it posts.
7. **Loot rules**: `LootRules.lua` takes an item, the reserves, the people present and the rolls, and returns who may roll, the order, and ties.
8. **Download**: officers get the addon from CurseForge, whose app also updates it (Shep, 2026-12-27). Each release also builds the zip on the planner's own site, as a way without CurseForge. A new version goes to CurseForge only when Shep starts the upload, so people are not sent an update at every merge (Shep, 2026-12-27), see [CurseForge steps](../../docs/curseforge.md). It is called Last Call Raids, because another addon is already called Last Call.
9. **Awarding**: with the body open, the game gives the item to the winner. The award is recorded only after the game reports the item gone. With the item in the loot master's bags, it goes on the trade list instead. When a trade opens with a winner, their items go into the window by themselves. The loot master checks them and accepts, and the items are marked traded only once the game says the trade went through.
10. **Copying loot**: `LootText.lua` writes the [loot text](./contracts/loot-text.md).
11. **Sharing loot**: `LootShare.lua` keeps everyone's copy of the awards the same, as the [loot sharing contract](./contracts/loot-sharing.md) says. It decides what to send and what to believe, and has no game calls, so tests can run two pretend addons against each other. The saved file holds received awards too, so loot is also safe when one game crashes.
12. **Game calls**: apart from drawing the window and `/lc check`, `Game.lua` is the only file that calls the game, so a patch that changes something means one file to fix.

`/lc` or `/lcr` opens the window, `/lc check` prints which game features work, and `/lc loot test`
runs a practice roll that posts nothing.

## Project Structure

```text
shared/src/characters.ts          # which name to use for each person
shared/src/night-text.ts          # one night for the addon
api/src/nights/people.ts          # saves in-game names
api/src/router.ts                 # the new route
web/src/parts/CopyRosters.tsx     # missing names and the copy button
addon/LastCallRaids/LastCallRaids.toc # name, version and the game's version number
addon/LastCallRaids/Text.lua # comparing names
addon/LastCallRaids/NightText.lua # reads the paste
addon/LastCallRaids/Night.lua # the pasted night and chosen raid
addon/LastCallRaids/Actions.lua # inviting and sorting, step by step
addon/LastCallRaids/Check.lua # /lc check
addon/LastCallRaids/Compare.lua # missing, extra, misplaced
addon/LastCallRaids/Groups.lua # which moves put everyone in place
addon/LastCallRaids/Jobs.lua # one boss's jobs as chat lines
addon/LastCallRaids/LootRules.lua # who may roll and who is ahead
addon/LastCallRaids/LootText.lua # writes the awards
addon/LastCallRaids/Loot.lua # rolling, awarding, and who got what
addon/LastCallRaids/Trade.lua # fills the trade window
addon/LastCallRaids/LootPage.lua # the loot tab
addon/LastCallRaids/AutoLoot.lua # sends unreserved loot to one person
addon/LastCallRaids/LootShare.lua # keeps copies in the raid the same
addon/LastCallRaids/Game.lua # every call to the game
addon/LastCallRaids/Look.lua # colors, buttons and lists in the neon look
addon/LastCallRaids/RaidPage.lua # the groups, and who is missing
addon/LastCallRaids/JobsPage.lua # who does what on each boss
addon/LastCallRaids/Window.lua # the header, tabs and buttons around the pages
addon/LastCallRaids/Art/ # pictures and the title font (SIL Open Font License)
addon/LastCallRaids/Main.lua # start, events and commands
addon/tests/                      # Lua tests
shared/tests/night-sample.txt     # made-up night that both sides must agree on
```

## Risks

| Risk | Plan |
| --- | --- |
| A loot mistake gives an item to the wrong person | The rules have their own tests, every award needs a press, automatic looting is off at first and skips reserved items, awards can be taken back, and the first raids start with a practice roll. Gargul is ready as the backup. |
| The game refuses to let the addon fill a trade window | Two other addons do this in WoW Forever, but ours has not tried it. If the game refuses, the trade list still shows what to give to whom, and the loot master puts it in by hand. |
| Using an item outside a trade would equip it | The addon checks that the trade window is still open right before each item, and stops if it closed. |
| Master loot behaves differently in WoW Forever | The test build tries it on real items before the loot page is built. If it fails, items go through the trade list. |
| Roll lines show only a first name | The test build checks. If so, two people with the same first name are shown for the loot master to choose. |
| Awards are lost when the game crashes | The game saves only on logout or reload. The guide says to copy loot before leaving, and 002 lets officers add awards by hand. |
| Someone in the raid sends made-up awards | Only messages from the Master Looter, the leader and assistants count, and an officer checks the list in the planner before saving. |
| Nobody else in the raid has the addon | Sharing cannot help then. The guide asks for two people per raid, and the reminder still reaches the loot master. |
| Both addons react to the same loot | Ours warns when Gargul is running, and the loot page can be turned off. |
| Few people have a known in-game name, or softres.it has only first names | T002 checks a real sheet. The missing list makes it a quick job, and each name is entered once. |
| A game patch breaks the addon | All game calls are in one file, `/lc check` says what broke, and the website still works. |

## Complexity Tracking

| Addition | Why | Simpler option not taken |
| --- | --- | --- |
| A second language, Lua | The game runs nothing else | None |
| Loot handling that Gargul already has | Shep asked for it, and awards then carry an exact time, night and raid | Reading only Gargul's export, which 002 supports either way |
