# Tasks: Consume check

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [consume lists](./contracts/consume-lists.md)

**Tests**: included.

`[US1]` names the user story. Approved by Shep on 2026-12-29, with the results open to everyone.

## Phase 1: Check first

- [ ] T001 [US1] With Shep's Warcraft Logs key and one real report, check what WoW Forever logs record at the pull: flasks, elixirs, food buffs and their IDs, and weapon oils. Note the time and points it takes in `research.md`, and correct the spells in the consume lists

## Phase 2: The rules (US1, US2)

- [x] T002 [P] [US2] Write `shared/src/game-data/consumes.ts` from the consume lists, with a test that every spec in the planner has one and that every item has a spell
- [x] T003 [US1] Write tests for the rules: each label, cheaper versions, different flask, Natural flasks in Onyxia's Lair, added after the pull, wipes, a changed spec, no spec, and not in this log. Then build `shared/src/consumes.ts`

## Phase 3: Reading reports (US1)

- [x] T004 [US1] Write tests with a made-up report: several pages, private, deleted, still uploading, wrong date, no key, and a site that is down. Then build `api/src/imports/warcraft-logs.ts`
- [x] T005 [US1] Write tests for saving, changing and removing links, two officers at once, the activity log, and what raiders can and can't get. Then build `api/src/nights/consumes.ts` and its calls
- [x] T006 [US1] Add a sample report to `api/src/dev/sample.ts`, so the page works on a computer without a key

## Phase 4: The page (US1, US2)

- [x] T007 [US1] Build `web/src/pages/Consumes.tsx` for a computer and a phone, and add it to the menu

## Phase 5: Release

- [x] T008 Add a browser test that saves a link, reads who had no flask and opens a raider, on a computer and a phone
- [x] T009 Update `docs/officer-guide.md`, `docs/raider-guide.md`, `docs/azure-setup.md` and `docs/roadmap.md`
- [ ] T010 After release, check five raiders by hand against Warcraft Logs with an officer

## Phase 6: The combat log file (US3)

- [ ] T011 [US3] With a real log file from Shep, write tests from a made-up one in the same form. Then read it in the browser and run the same rules

## Order

- T001 was planned first. It needs Shep's key, so Phases 2 to 5 were built meanwhile from made-up reports. Nothing is released before T001. If logs don't record something, its column is dropped and Shep is told.
- Phases 2 to 5 are released together. Phase 6 is a separate release.
