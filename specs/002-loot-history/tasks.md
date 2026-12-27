# Tasks: Loot History

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Tests**: included. The constitution requires them for imports, and they come first.

`[P]` means the task can run beside others. `[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: Foundation

- [ ] T001 Read a real export from the guild's Gargul in WoW Forever, both kinds if it has them, and correct [research.md](./research.md) and [contracts/api.md](./contracts/api.md). Keep the export out of the repository
- [ ] T002 Build Characters in `api/src/characters.ts` with `PUT /characters`, unless 004 already has
- [ ] T003 [P] Add item numbers and names for the three raids in `shared/src/game-data/items.ts`, and say in `docs/new-raid.md` how to add a raid's items

## Phase 2: Save the night's loot (US1)

- [ ] T004 [US1] Write tests for reading both exports: headings, repeated headings, times, realms, extra lines, bad lines, oversized text
- [ ] T005 [US1] Build `shared/src/loot/gargul.ts`
- [ ] T006 [US1] Write tests for picking awards by date and time, past midnight, two nights on a date, matching winners, pasting twice, two officers' exports and real doubles
- [ ] T007 [US1] Build `shared/src/loot/loot.ts`
- [ ] T008 [US1] Build saving in `api/src/loot.ts` with version checks, activity entries and what finishing, reopening and deleting a night do, with tests
- [ ] T009 [US1] Build the paste and check in `web/src/parts/Loot.tsx`, with the reminder on finished nights

**Checkpoint**: loot can be recorded. Release here, so history starts building up.

## Phase 3: See and fix loot (US2 and US3)

- [ ] T010 [US2] List each raid's loot on the night's page for everyone
- [ ] T011 [US3] Add changing, adding and removing awards, and **No loot tonight**
- [ ] T012 [US2] Build `GET /loot` and `web/src/pages/Loot.tsx`, by person and by item, and test it with 150 nights

## Phase 4: Google Sheet and release

- [ ] T013 [US4] Write the Loot tab, with a test that a Google problem doesn't stop saving
- [ ] T014 Add browser tests that follow [quickstart.md](./quickstart.md)
- [ ] T015 Update `docs/officer-guide.md`, `docs/raider-guide.md` and `docs/roadmap.md`
- [ ] T016 Once 004 can export loot, read its format in `shared/src/loot/addon.ts`, with tests for cut-off text, undone awards and pasting twice
- [ ] T017 After a real raid, paste its export and check every award with the loot master

## Order

- T001 comes before T004 to T009, because it can change the format.
- Phases 3 and 4 need Phase 2.
- T016 waits for 004 and does not hold up the release.
