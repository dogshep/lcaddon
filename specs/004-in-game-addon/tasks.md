# Tasks: In-Game Addon

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [night text](./contracts/night-text.md), [loot text](./contracts/loot-text.md), [API](./contracts/api.md), [data model](./data-model.md)

No feature code starts before Shep approves the plan. Start from `main` after PR 21, which splits the night files, is merged. `[P]` tasks can be done side by side.

## Phase 1: Find out

- [ ] T001 An officer reads the game's version number ([quickstart.md](./quickstart.md))
- [ ] T002 Check on a real softres.it sheet whether names hold first and last names, and note it in `research.md`
- [ ] T003 Make the test build: `/lc check` tries names in and out of combat, invites, moves, swaps, rolls and master loot, and prints ok or FAILED
- [ ] T004 An officer and two helpers run the test build, and the results go in `research.md`

**Decision point**: a FAILED line changes the plan for that part before it is built.

## Phase 2: Planner side (US1, US2)

- [ ] T005 [US1] Write tests, then pick each person's name in `shared/src/characters.ts`
- [ ] T006 [US1] Save names with `PUT /characters` in `api/src/nights/people.ts` and `api/src/router.ts`, with an activity entry and tests. Skip if 002 already built it
- [ ] T007 [US1] List rostered people without a name, with a box for each, in `web/src/parts/CopyRosters.tsx`
- [ ] T008 [US2] Write `shared/tests/night-sample.txt` and tests, then `shared/src/night-text.ts`, reserves included
- [ ] T009 [US2] Add **Copy for addon**, asking to save first when there are changes, with a browser test in `e2e/copy-rosters.spec.ts`

## Phase 3: Raid page (US2, US3) 🎯 Release 1

- [ ] T010 [P] Add Lua tests and `luacheck` to `.github/workflows/ci.yml`
- [ ] T011 [US2] Write tests on the same sample, then `addon/LastCall/NightText.lua`
- [ ] T012 [US2] Write tests, then `addon/LastCall/Compare.lua`, covering shared first names, accents and stand-ins
- [ ] T013 [US2] Build the window, raid choice, saved position and commands
- [ ] T014 [US3] Add **Invite**, with the pause at five people
- [ ] T015 [US3] Write tests, then plan the moves in `addon/LastCall/Groups.lua`, and add **Sort groups**
- [ ] T016 Package the addon as a zip in `.github/workflows/`, with one `LastCall/` folder at its root
- [ ] T017 [P] Write install and use steps in `docs/addon.md` and link them from the officer guide and Help page
- [ ] T018 An officer does the Release 1 checks, then uses it on a real raid night

## Phase 4: Loot page (US4, US5) Release 2

- [ ] T019 [US4] Write tests for reserves, main and off-spec, second rolls, ties, wrong ranges and people outside the raid, then `addon/LastCall/LootRules.lua`
- [ ] T020 [US4] Read the items on an open body and in the loot master's bags, and show who reserved each
- [ ] T021 [US4] Roll out an item: post it to the raid, count down, collect rolls
- [ ] T022 [US4] Award from the body, recording it only after the game confirms, and take an award back
- [ ] T023 [US4] Keep the list of items to trade, and mark an item as traded when it changes hands
- [ ] T024 [US4] Add **Disenchant**, the practice roll, the Gargul warning, and a switch to turn the loot page off
- [ ] T025 [US5] Write tests, then `addon/LastCall/LootText.lua` and **Copy loot**. Its sample file is shared with 002's reader
- [ ] T026 [P] Add loot to `docs/addon.md`, with the reminder to copy before leaving
- [ ] T027 An officer does the Release 2 checks, then uses it on a real raid with Gargul ready

## Phase 5: Boss assignments (US6, after 005) Release 3

- [ ] T028 [US6] Write and read the `job` line, using 005's saved jobs
- [ ] T029 [US6] Show jobs for each boss, and mark people who are not in the raid
- [ ] T030 [US6] Post one boss to raid chat from a button, spaced out so the game accepts every line
- [ ] T031 [US6] Try it on a real raid night

## Order

- Phase 1 comes first. T005 to T009 can start alongside it.
- Phases 4 and 5 need Phase 3, and either can come first.
- If Gargul keeps invites and groups, T014 and T015 become a Copy for Gargul button, after an officer shows what Gargul's import accepts.
