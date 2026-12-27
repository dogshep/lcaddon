# Implementation Plan: In-Game Addon

**Branch**: `004-in-game-addon` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

The planner learns in-game names and copies a raid into Gargul, which invites and sorts. Then a small
Last Call addon reads a pasted night, shows who is missing, and later shows boss assignments. See
[research](./research.md) for what was checked and what still needs a test in the game.

## Technical Context

**Language/Version**: TypeScript on Node.js 22 for the planner, as today. Lua 5.1 for the addon, which is what the game runs.

**Primary Dependencies**: none added, in the planner or the addon

**Storage**: one new record in Azure Table Storage, and the addon's saved variables ([data model](./data-model.md))

**Testing**: Vitest and Playwright for the planner. Plain Lua 5.1 tests and `luacheck` for the addon, run by the same GitHub checks. Tests outside the game prove the reading and the lists, not the game's own behavior, so each release also has [checks in the game](./quickstart.md).

**Target Platform**: WoW Forever, Horde, Normal realm

**Project Type**: web application plus a game addon

**Performance Goals**: reading a 40-player paste causes no visible pause, and the list updates within a second of someone joining

**Constraints**: no web access from the game, no group moves in combat, no names or keys in the public repository

**Scale/Scope**: a handful of officers, one night at a time, up to 40 people

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. The first release adds a button and no install. The addon is one window. |
| II. Keep the Tools People Know | Pass. Gargul keeps loot, and invites too unless Story 5 is chosen. |
| III. No Accounts for Raiders | Pass. Raiders need nothing. Jobs reach them in raid chat. |
| IV. Officers Decide | Pass. Nothing is invited, moved or posted without a button press, and nobody is ever removed. |
| V. Raid Night Must Not Break | Pass. A broken paste never replaces a good one, and the web page still shows everything. |
| VI. Public Code, Private Guild Data | Pass. Names travel only through the officer's clipboard. Samples are made up. |
| VII. Game Content Is Data | Pass. Raids, sizes and jobs come from the paste. |

## How it works

1. **Names**: `shared/src/characters.ts` picks each person's name. The roster lists anyone without one above the copy buttons, with a box to type it.
2. **Gargul text**: `shared/src/gargul-groups.ts` writes one raid in the form T001 finds. It is a separate file, because Gargul can change its format.
3. **Night text**: `shared/src/night-text.ts` writes the [night text](./contracts/night-text.md).
4. **Reading**: `NightText.lua` turns the paste into a table, or an error in plain words. It calls nothing from the game, so it can be tested anywhere.
5. **Comparing**: `Compare.lua` takes the chosen raid and the people in the group and returns who is missing, extra or misplaced. It also calls nothing from the game.
6. **Window**: `Window.lua` shows the lists and refreshes on `GROUP_ROSTER_UPDATE`, at most once a second.
7. **Game calls**: `Game.lua` is the only file that calls the game, so a patch that changes something means one file to fix.

`/lastcall` or `/lc` opens the window, and `/lc check` prints which game features work.

## Project Structure

```text
shared/src/characters.ts          # which name to use for each person
shared/src/gargul-groups.ts       # one raid for Gargul
shared/src/night-text.ts          # one night for our addon
api/src/nights/people.ts          # saves in-game names
api/src/router.ts                 # the new route
web/src/parts/CopyRosters.tsx     # missing names and the copy buttons
addon/LastCall/LastCall.toc       # name, version and the game's version number
addon/LastCall/NightText.lua      # reads the paste
addon/LastCall/Compare.lua        # missing, extra, misplaced
addon/LastCall/Game.lua           # every call to the game
addon/LastCall/Window.lua         # the window
addon/LastCall/Main.lua           # start, events and commands
addon/tests/                      # Lua tests, using the same sample as Vitest
shared/tests/night-sample.txt     # made-up night that both sides must agree on
```

## If Story 5 is chosen

- **Inviting** sends one invite every half second and pauses at five people until the game reports a raid. Someone counts as in only when they appear in the group, because the game's replies are unclear.
- **Sorting** works out the moves first, uses a swap when a group is full, does one move at a time, and waits for the game to confirm each. It stops when combat starts and offers to continue after.
- Only the raid leader can invite, so the button says so for everyone else.

## Risks

| Risk | Plan |
| --- | --- |
| Gargul does not accept a paste that fits, or mishandles last names | T001 checks before any code. If it fails, Shep decides on Story 5 instead. |
| Few people have a known in-game name | The missing list makes it a quick job, and each name is entered once. |
| softres.it has first names only, or typos | T002 checks a real sheet. Officers can correct any name. |
| A game patch breaks the addon | All game calls are in one file, `/lc check` says what broke, and the website still works. |
| The game hides roster names in combat | The test build checks. If so, the lists refresh after combat. |

## Complexity Tracking

A second language is the one addition. The game runs only Lua, so there is no simpler way. Stage 1 avoids it entirely.
