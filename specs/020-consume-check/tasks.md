# Tasks: Consume check

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [consume lists](./contracts/consume-lists.md)

**Tests**: included.

`[US1]` names the user story. Approved by Shep on 2026-12-29, with the results open to everyone.

## Phase 1: Check first

- [x] T001 [US1] With Shep's Warcraft Logs key and one real report, check what WoW Forever logs record at the pull: flasks, elixirs, food buffs and their IDs, and weapon oils. Note the time and points it takes in `research.md`, and correct the spells in the consume lists

Checked on 2026-12-29 on the live page, with one real report of 17 pulls. Every raider had a list of buffs, a spec and gear on every pull. Food is called "Well Fed", and the weapon oil numbers fit the classes that use them. Time and points were not measured.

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

## Phase 7: Reports on their own (US4)

Approved by Shep on 2026-12-29.

- [x] T012 [US4] Write tests for saving, reading again, picking specs, removing, saving twice, the activity log, and what raiders can and can't get. Then build it in `api/src/nights/consumes.ts` and its calls
- [x] T013 [US4] Add **Check another report** and **Save it on its own** to the page, with a browser test on a computer and a phone, and update the officer guide

## Phase 8: Correct the page (US1)

Phases 8 to 10 were approved by Shep on 2026-12-31. T015 is built, but reading the 2026-12-29 report again on the live site is left.

- [x] T014 [US1] Write tests with each of the five elixirs drunk before the pull, then mark them in the game data and show "Not in this log" instead of missing
- [ ] T015 [US1] List every buff that was active but not in the game's list, from the real file, in case there are more than five. Ask Warcraft Logs for these five from the start of the report, with tests for a reply with and without them. After release, read the 2026-12-29 report again and compare it with the numbers in [research](./research.md)

## Phase 9: The combat log file (US3)

- [x] T011 [US3] Write tests from a made-up file in the real form: buffs drunk before the pull, ended, run out or lost on death, two raids in one file, two weapons, a cut-off last line, unknown lines, and not a combat log. Then build `shared/src/combat-log.ts`
- [x] T016 [US3] Try to work out the spec from the talent points, against the 20 known ones. Leave it out if any is wrong
  Changed while building: the spec comes from what people cast, not from talent points, because the points of
  one tree can't be told from another's. It was right for all 20 raiders on all 16 pulls.
- [x] T017 [US3] Write tests for saving a found log: shape, size, unlisted spells, two officers at once, the activity log, and the same raid from a file and a report. Then accept it in `api/src/nights/consumes.ts`
- [x] T018 [US3] Build `web/src/parts/ConsumeFile.tsx`, with a browser test on a computer and a phone, and update the officer guide with where the file is and how to turn logging on
- [x] T019 [US3] Read the real file of 2026-12-29 on Shep's computer and compare it with its report (SC-005, SC-006)

Checked on 2026-12-31: the real file is read in under a second outside a browser. It gives the same as its report, and
adds the five elixirs. A copy of both on one night still counts 13 bosses.

## Phase 10: The ready check (US5)

On 2027-01-01 Shep asked to build it before T020's result, so T021 to T023 are built and untried in the game.

- [ ] T020 [US5] Shep types `/rt flask` and `/rt food` in Hyjal between two bosses, with Method Raid Tools on. If names come back, buffs can be read there. If nothing comes back, stop here and tell Shep
- [x] T021 [US5] Write `addon/LastCallRaids/Consumes.lua` from the game data, with a test that they match
- [x] T022 [US5] Write tests for `Ready.lua`: each result, running out soon, can't tell, no pasted night, and hidden values. Then build it with its calls in `Game.lua`
- [x] T023 [US5] Build the list and **Tell the raid**, with a switch to turn it off, and update `docs/addon.md`
- [ ] T024 [US5] Try it at a real ready check, with one person missing a flask, and see whether the five elixirs can be read

## Phase 11: Exactly what to bring (US6)

Asked for by Shep on 2026-12-31. The layout was picked while building, so merging the pull request is Shep's approval of it.

- [x] T025 [US6] Add each item's number and icon to the game data, checked against Wowhead's tooltips, with a test that every recommended item has both
- [x] T026 [US6] Write tests for people of different specs missing the same kind of consume, then group them by what they should bring in `shared/src/consumes.ts`
- [x] T027 [US6] Show icons and links in the missing lists, the details and the spec's list, with a browser test on a computer and a phone, and update both guides

## Phase 12: Mana potions and runes (US7)

Asked for and described by Shep on 2026-12-31.

- [x] T028 [US7] Write tests for bosses, wipes, trash, two logs and two raids in one file, then count them in `shared/src/combat-log.ts`, `api/src/imports/warcraft-logs.ts` and `shared/src/consumes.ts`
- [x] T029 [US7] Show the totals in `web/src/parts/ConsumeMana.tsx`, with a browser test on a computer and a phone, and update both guides
- [ ] T030 [US7] After release, read the 2026-12-29 report again and compare it with its file: 75 mana potions, 18 Dark Runes and 33 Demonic Runes

## Order

- T001 was planned first. It needs Shep's key, so Phases 2 to 5 were built meanwhile from made-up reports. Nothing is released before T001. If logs don't record something, its column is dropped and Shep is told.
- Phases 2 to 5 are released together. Phases 8, 9 and 10 are separate releases, in that order.
- T020 needs no code, so it can happen on any raid night before Phase 10.
