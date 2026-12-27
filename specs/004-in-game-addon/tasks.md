# Tasks: In-Game Addon

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [night text](./contracts/night-text.md), [API](./contracts/api.md), [data model](./data-model.md)

No feature code starts before Shep approves the plan. Start from `main` after PR 21, which splits the night files, is merged. `[P]` tasks can be done side by side.

## Phase 1: Find out

- [ ] T001 An officer does the four steps in [quickstart.md](./quickstart.md) and sends the screenshots. Record Gargul's form in `contracts/gargul-text.md`
- [ ] T002 Check on a real softres.it sheet whether names hold first and last names, and note it in `research.md`

**Decision point**: if Gargul's import does not fit, ask Shep about Story 5 before going on.

## Phase 2: In-game names (US1)

- [ ] T003 [US1] Write tests, then pick each person's name in `shared/src/characters.ts`
- [ ] T004 [US1] Save names with `PUT /characters` in `api/src/nights/people.ts` and `api/src/router.ts`, with an activity entry and tests. Skip if 002 already built it
- [ ] T005 [US1] List rostered people without a name, with a box for each, in `web/src/parts/CopyRosters.tsx`

## Phase 3: Copy for Gargul (US2) 🎯 Release 1

- [ ] T006 [US2] Write tests, then write one raid for Gargul in `shared/src/gargul-groups.ts`, open spots included
- [ ] T007 [US2] Add **Copy for Gargul** to each raid, asking to save first when there are changes
- [ ] T008 [P] [US2] Add a browser test in `e2e/copy-rosters.spec.ts`
- [ ] T009 [P] [US2] Update `docs/officer-guide.md` and the Help page, with the loot method reminder
- [ ] T010 [US2] An officer does the Release 1 checks in the game

## Phase 4: Addon base (US3)

- [ ] T011 [US3] Make the test build: `/lc check` tries reading the group's names in and out of combat, both name forms, and the group functions, and prints ok or FAILED
- [ ] T012 [P] [US3] Add Lua tests and `luacheck` to `.github/workflows/ci.yml`
- [ ] T013 [US3] Write `shared/tests/night-sample.txt` and tests, then `shared/src/night-text.ts`
- [ ] T014 [US3] Write tests on the same sample, then `addon/LastCall/NightText.lua`

## Phase 5: Who is missing (US3) Release 2

- [ ] T015 [US3] Write tests, then `addon/LastCall/Compare.lua`, covering shared first names, accents and stand-ins
- [ ] T016 [US3] Build the window, raid choice, saved position and commands
- [ ] T017 [US3] Add **Copy for addon** to the night page
- [ ] T018 [US3] Package the addon as a zip in `.github/workflows/`, with one `LastCall/` folder at its root
- [ ] T019 [P] [US3] Write install steps in `docs/addon.md` and link them from the Help page
- [ ] T020 [US3] An officer does the Release 2 checks in the game

## Phase 6: Boss assignments (US4, after 005)

- [ ] T021 [US4] Write and read the `job` line, using 005's saved jobs
- [ ] T022 [US4] Show jobs for each boss, and mark people who are not in the raid
- [ ] T023 [US4] Post one boss to raid chat from a button, spaced out so the game accepts every line
- [ ] T024 [US4] Try it on a real raid night

## Phase 7: Invite and sort (US5, only if chosen)

- [ ] T025 [US5] Test three or more invites in a row and a swap between full groups in the test build
- [ ] T026 [US5] Write tests, then plan the moves in `addon/LastCall/Groups.lua`
- [ ] T027 [US5] Add **Invite** and **Sort groups**, which stop in combat and never remove anyone
- [ ] T028 [US5] Try it with a small group, then on a real raid night

## Order

- T001 and T002 come first and need no code.
- Phase 2 comes before Phases 3 to 5. Phase 3 is useful alone, and Phase 4 does not wait for it.
- Phase 6 needs Phase 5 and feature 005. Phase 7 needs Phase 5 and Shep's choice.
