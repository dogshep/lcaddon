# Tasks: In-Game Addon

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [night text](./contracts/night-text.md), [loot text](./contracts/loot-text.md), [API](./contracts/api.md), [data model](./data-model.md)

No feature code starts before Shep approves the plan. Start from `main` after PR 21, which splits the night files, is merged. `[P]` tasks can be done side by side.

## Phase 1: Find out

- [ ] T001 An officer reads the game's version number ([quickstart.md](./quickstart.md))
- [ ] T002 Check on a real softres.it sheet whether names hold first and last names, and note it in `research.md`
- [x] T003 Make the test build: `/lc check` tries names in and out of combat, invites, moves, swaps, rolls and master loot, and prints ok or FAILED
- [ ] T004 An officer and two helpers run the test build, and the results go in `research.md`

**Decision point**: a FAILED line changes the plan for that part before it is built.

## Phase 2: Planner side (US1, US2)

- [x] T005 [US1] Write tests, then pick each person's name in `shared/src/characters.ts`
- [x] T006 [US1] Save names with `PUT /characters` in `api/src/nights/people.ts` and `api/src/router.ts`, with an activity entry and tests. Skip if 002 already built it
- [x] T007 [US1] List rostered people without a name, with a box for each, in `web/src/parts/CopyRosters.tsx`
- [x] T008 [US2] Write `shared/tests/night-sample.txt` and tests, then `shared/src/night-text.ts`, reserves included
- [x] T009 [US2] Add **Copy for addon**, asking to save first when there are changes, with a browser test in `e2e/copy-rosters.spec.ts`

## Phase 3: Raid page (US2, US3) 🎯 Release 1

- [x] T010 [P] Add Lua tests and `luacheck` to `.github/workflows/ci.yml`
- [x] T011 [US2] Write tests on the same sample, then `addon/LastCallRaids/NightText.lua`
- [x] T012 [US2] Write tests, then `addon/LastCallRaids/Compare.lua`, covering shared first names, accents and stand-ins
- [x] T013 [US2] Build the window, raid choice, saved position and commands
- [x] T014 [US3] Add **Invite**, with the pause at five people
- [x] T015 [US3] Write tests, then plan the moves in `addon/LastCallRaids/Groups.lua`, and add **Sort groups**
- [x] T016 Package the addon as a zip on the planner's site in `scripts/prepare-release.mjs`, with one `LastCallRaids/` folder at its root
- [x] T017 [P] Write install and use steps in `docs/addon.md` and link them from the officer guide and Help page
- [x] T038 Rename the addon to Last Call Raids and prepare it for CurseForge: page text, changelog and uploads from GitHub, started by hand (Shep, 2026-12-27)
- [x] T040 Give the window the neon look with tabs and the raid as groups (Shep chose it from three drawings, 2026-12-27)
- [x] T041 Let `/lc check` keep testing by itself during a raid, for the raid test on 2026-12-29 (`RaidCheck.lua`)
- [x] T039 Shep puts it on CurseForge once it has worked in the game, then add its project number
- [x] T042 [US8] Write tests for planned roles, roles changed by hand, pugs, fights and refusals, then `addon/LastCallRaids/Roles.lua`, and add **Set roles**
- [x] T043 [US8] Let the leader or an assistant pick a role for one person in the window, with tests
- [x] T044 [P] [US8] Add roles to `docs/addon.md` and the changelog
- [x] T045 [US8] Shep tries it with one other person before using it on a raid
- [x] T046 [US9] Write tests for one answer from several copies, repeated questions, Master Looter off and blocked chat, then answer `!ml`
- [x] T047 [P] [US9] Add `!ml` to `docs/addon.md`, `docs/raider-guide.md` and the changelog
- [ ] T018 An officer does the Release 1 checks, then uses it on a real raid night

## Phase 4: Loot page (US4, US5) Release 2

- [x] T019 [US4] Write tests for reserves, main and off-spec, second rolls, ties, wrong ranges and people outside the raid, then `addon/LastCallRaids/LootRules.lua`
- [x] T020 [US4] Read the items on an open body and in the loot master's bags, and show who reserved each
- [x] T021 [US4] Roll out an item: post it to the raid, count down, collect rolls
- [x] T022 [US4] Award from the body, recording it only after the game confirms, and take an award back
- [x] T023 [US4] Keep the list of items to trade, and mark an item as traded when it changes hands
- [x] T037 [US4] Write tests for a closed window, two of the same item, more than six items and a cancelled trade, then put a winner's items in the trade window when it opens, with a **Trade** button on the list and a switch to turn it off (Shep, 2026-12-27)
- [x] T024 [US4] Add **Disenchant**, the practice roll, the Gargul warning, and a switch to turn the loot page off
- [x] T032 [US4] Let the leader make anyone the Master Looter, from the raid page and `/lc ml`, and add it to `/lc check groups` (officer feedback, 2026-12-27)
- [x] T033 [US4] Write tests, then send unreserved items of chosen qualities to a chosen person when the loot master opens a body (officer feedback, 2026-12-27)
- [x] T048 [US4] Write tests, then **Keep all loot for the end**, and list looted items that never bind (Shep, 2026-12-30)
- [x] T049 [US4] Write tests, then open the trade right after an award from the bags, with a switch (Shep, 2026-12-31)
- [x] T025 [US5] Write tests, then `addon/LastCallRaids/LootText.lua` and **Copy loot**. Its sample file is shared with 002's reader
- [x] T034 [US7] Write tests with two pretend addons for lost messages, late joiners, undone awards and a loot master who left, then `addon/LastCallRaids/LootShare.lua`
- [x] T035 [US7] Send and receive through `Game.lua`, waiting during boss fights, `/lc check share` already tests sending
- [x] T036 [US7] Remind people who hold loot nobody copied, and stop once someone has
- [x] T026 [P] Add loot to `docs/addon.md`, with the reminder to copy before leaving
- [ ] T027 An officer does the Release 2 checks, then uses it on a real raid with Gargul ready

## Phase 5: Boss assignments (US6, after 005) Release 3

- [x] T028 [US6] Write and read the `job` line, using 005's saved jobs
- [x] T029 [US6] Show jobs for each boss, and mark people who are not in the raid
- [x] T030 [US6] Post one boss to raid chat from a button, spaced out so the game accepts every line
- [ ] T031 [US6] Try it on a real raid night

## Order

- Phase 1 comes first. T005 to T009 can start alongside it.
- Phases 4 and 5 need Phase 3, and either can come first.
