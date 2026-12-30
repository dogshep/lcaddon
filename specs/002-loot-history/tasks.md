# Tasks: Loot History

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Tests**: included. The constitution requires them for imports, and they come first.

`[P]` means the task can run beside others. `[US1]` names the user story. Shep approved this list on 2026-12-27.

## Phase 1: Foundation

- [x] T001 Read a real `/gl export` from the guild and correct [research.md](./research.md) and [contracts/api.md](./contracts/api.md). Keep the export out of the repository
- [x] T002 Build Characters in `api/src/nights/people.ts` with `PUT /characters`. 004 built it
- [x] T003 [P] Add item numbers and names for the three raids in `shared/src/game-data/items.ts`, and say in `docs/new-raid.md` how to add a raid's items

## Phase 2: Save the night's loot (US1)

- [x] T004 [US1] Write tests for reading both exports: headings, repeated headings, times, realms, extra lines, bad lines, oversized text
- [x] T005 [US1] Build `shared/src/loot/gargul.ts`
- [x] T006 [US1] Write tests for picking awards by date and time, past midnight, two nights on a date, two raids on one evening with the same winner, matching winners, pasting twice, two officers' exports and real doubles
- [x] T007 [US1] Build `shared/src/loot/loot.ts`
- [x] T008 [US1] Build saving in `api/src/nights/loot.ts` with version checks, activity entries and what finishing, reopening and deleting a night do, with tests
- [x] T009 [US1] Build the paste and check in `web/src/parts/Loot.tsx`, with the reminder on finished nights

**Checkpoint**: loot can be recorded. Release here, so history starts building up.

## Phase 3: See and fix loot (US2 and US3)

- [x] T010 [US2] List each raid's loot on the night's page for everyone
- [x] T011 [US3] Add changing, adding and removing awards, and **No loot tonight**
- [x] T012 [US2] Build `GET /loot` and `web/src/pages/Loot.tsx`, by person and by item, and test it with 150 nights

## Phase 4: Google Sheet and release

- [x] T013 [US4] Write the Loot tab, with a test that a Google problem doesn't stop saving
- [x] T014 Add browser tests that follow [quickstart.md](./quickstart.md)
- [x] T015 Update `docs/officer-guide.md`, `docs/raider-guide.md` and `docs/roadmap.md`
- [x] T016 Once 004 can export loot, read its format in `shared/src/loot/addon.ts`, with tests for cut-off text, undone awards and pasting twice
- [ ] T017 After a real raid, paste its export and check every award with the loot master

## Order

- Phases 3 and 4 need Phase 2.
- T016 waits for 004 and does not hold up the release.
