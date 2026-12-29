# Tasks: Raid Night Planner

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Tests**: included, because the project rules require them for imports and splitting. Write them first.

`[P]` means the task can run beside others. `[US1]` names the user story. Shep approved this list on 2026-12-26.

## Phase 1: Setup

- [x] T001 Create the `shared`, `api`, `web` and `e2e` packages with TypeScript
- [x] T002 [P] Add formatting, linting and Vitest
- [x] T003 [P] Add local running with the storage emulator, and write the steps in `README.md`
- [x] T004 Add checks on every pull request in `.github/workflows/ci.yml`

## Phase 2: Foundation

- [x] T005 Define the shared types in `shared/src/types.ts`
- [x] T006 [P] Add raid types, classes, specs and buffs in `shared/src/game-data/`
- [x] T007 Build storage with version checks in `api/src/storage/`
- [x] T008 Build the officer link check and replacement in `api/src/auth/`
- [x] T009 [P] Build the public view that removes Discord IDs, with a test that fails if one appears, in `api/src/nights.ts`

## Phase 3: One page per night (US1, P1)

- [x] T010 [P] [US1] Write import tests using made-up samples in the real formats, in `api/tests/`
- [ ] T011 [US1] Check every Raid-Helper spec name against its WoW class with test signups
- [x] T012 [US1] Build the Raid-Helper import in `api/src/imports/raid-helper.ts`
- [x] T013 [US1] Build the softres.it import and pasted CSV in `api/src/imports/softres.ts`
- [x] T014 [US1] Build matching by Discord user, saved match, then officer choice in `shared/src/matching.ts`
- [x] T015 [US1] Build the night, refresh, paste, signup and match calls in `api/src/nights.ts` and `api/src/router.ts`
- [x] T016 [US1] Build the raid night page in `web/src/pages/Night.tsx`
- [x] T017 [US1] Build the officer form to create a night and fix matches in `web/src/pages/NewNight.tsx`
- [x] T018 [US1] Show data age, failed sites, missing reserves and missing signups
- [x] T019 [US1] Create the Azure resources and automatic releases, with Shep's account and approval
- [x] T020 [US1] Add the browser test for viewing without the officer link
- [ ] T021 [US1] Check a real night where people both signed up and reserved

**Checkpoint**: the page is useful for a real raid, with splits still done by hand.

## Phase 4: Balanced splits (US2, P1)

- [x] T022 [P] [US2] Write splitter tests for 20, 28, 39 and 45 people, contested loot, missing roles and repeat runs
- [x] T023 [US2] Build scoring in the FR-009 order in `shared/src/split/score.ts`
- [x] T024 [US2] Build the splitter in `shared/src/split/split.ts`
- [x] T025 [US2] Build the notes for roles, buffs, contested items and pug spots in `shared/src/split/notes.ts`
- [x] T026 [US2] Add the split call and the Split button
- [x] T027 [US2] Build settings for targets, important items and pairs in `web/src/pages/Settings.tsx`
- [ ] T028 [US2] Have an officer review the buff list

## Phase 5: Edit, lock and share (US3, P1)

- [x] T029 [US3] Add moving, pinning and benching, by drag or by tap on a phone
- [x] T030 [US3] Save rosters and handle two officers editing at once
- [x] T031 [US3] Add lock, unlock and flags for later changes
- [x] T032 [P] [US3] Add browser tests for editing, locking and refused edits

**Checkpoint**: first full release for a Tuesday raid.

## Phase 6: Thursday follows Tuesday (US4, P2)

- [x] T033 [P] [US4] Write tests for weekly saves and the reset time
- [x] T034 [US4] Add finishing a night, confirming who raided and writing weekly saves
- [x] T035 [US4] Keep saved characters in their raid when splitting

## Phase 7: Onyxia's Lair and 10-player raids (US5, P2)

- [x] T036 [P] [US5] Write tests for 10 and 40-player splits, mains before alts and overlapping times
- [x] T037 [US5] Support several raids and sheets in one night, and a partial set of 10-player raids
- [x] T038 [US5] Add mains and alts to the officer page

## Phase 8: History and export (US6, P3)

- [x] T039 [US6] Add the list of past nights
- [x] T040 [US6] Add the spreadsheet export

- [x] T044 [US6] Replace the download with a tab for each night in the guild's Google Sheet, as Shep chose on 2026-12-26
- [x] T045 [US6] Keep each night's tab current before the rosters are locked, as Shep asked on 2026-12-26
- [x] T046 [US6] Add notes about people that go both ways between the sheet and the page, and lock the sheet's other columns

## Phase 9: Release checks

- [ ] T041 Run every check in [quickstart.md](./quickstart.md)
- [x] T042 Review access, link checks and stored data
- [x] T043 Write a one-page officer guide in `docs/officer-guide.md`

## Phase 10: A night signed up for elsewhere (FR-026)

For the raid on 2026-12-29, whose signups are on oxm.gg. The plan: one officer call,
`POST nights/{id}/signups/reserves`, uses the matching already in `shared/src/matching.ts` to find who
reserved but is not on the list, and saves them as people added by hand. The button goes under
**Reserved but not signed up**. No new record, page or setting.

- [x] T047 Write tests for a new sheet, a second press, two characters of one Discord user, a reserve without a Discord user and an unknown spec
- [x] T048 Add the call, its activity log line and the button
- [x] T049 Update `docs/officer-guide.md`, and add a browser test

## Phase 11: See what splitting again changed (FR-027)

Shep asked for this on 2026-12-27. The plan: the page keeps the rosters it had when **Split again** was
pressed and compares them with the ones on screen. The comparison is a rule in `shared/src`, and
`rosterChanges`, which words the activity log, uses the same one. The list is a new piece in
`web/src/parts`, and `RaidCard` marks the people. Nothing is stored, and there is no new call,
page or setting. How people are split does not change.

- [x] T050 Write tests for people who moved, were added or came out, a raid where only groups changed, someone in raids at two times, and a split that changes nothing
- [x] T051 Add the comparison, and use it in the activity log's wording
- [x] T052 Add the list and the marks, and clear them on save and discard
- [x] T053 Update `docs/officer-guide.md`, and add a browser test

## Phase 12: Start the rosters over (FR-028)

Shep asked for this on 2026-12-29. The plan: a rule in `shared/src/rosters.ts` gives empty rosters, and
**Clear rosters** under **More > Change this night** puts them on the page as an unsaved change. Saving
and discarding work as they do today. There is no new call, page or setting.

- [x] T054 Write a test for the rule, and add it
- [x] T055 Add the button, a browser test and a line in `docs/officer-guide.md`

## Order

- Phases 1 and 2 come first. Phase 3 needs both.
- Phases 4 and 5 follow Phase 3 in order. Phases 6 and 7 need Phase 5.
- Phase 8 only needs Phase 3. T044 replaces T040's download.
- The first full release is T001 to T032. Later phases can follow after the first raid.
