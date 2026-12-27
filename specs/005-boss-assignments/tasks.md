# Tasks: Boss Assignments

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Tests**: included. Filling is the core of the feature, so its tests come first.

`[P]` means the task can run beside others. `[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: Foundation

- [x] T001 [P] Add the job, list and assignment types in `shared/src/types.ts`, and the `jobs` and `assignments` records in `api/src/storage/store.ts`
- [x] T002 [P] Add the ability list in `shared/src/game-data/abilities.ts`
- [x] T003 [P] Add made-up jobs for the tests and the local sample night
- [ ] T004 An officer checks [who can do what](./research.md#who-can-do-what). Building can go on meanwhile

## Phase 2: Fill, change and see (US1 to US4, P1)

- [x] T005 [US1] Write tests for filling: scarce people first, one job each when possible, second jobs, tanks, open jobs, the same answer twice, unknown classes and separate raids
- [x] T006 [US1] Build filling in `shared/src/jobs/fill.ts`
- [x] T007 [P] [US4] Write tests for and build lost, cancelled, unusual and doubled in `shared/src/jobs/state.ts`
- [x] T008 [US2] Write tests for saving: wrong version, finished and locked nights, someone not in the raid, and limits
- [x] T009 [US2] Build reading and saving in `api/src/nights/jobs.ts`, with activity log sentences, and delete a night's jobs with the night
- [x] T010 [US3] Show each raid's jobs by boss in `web/src/parts/JobsCard.tsx`, and a person's own jobs when their name is found
- [x] T011 [US1] Add **Fill jobs**, **Clear jobs** and **Save jobs**, with warnings in words
- [x] T012 [US2] Add picking a person for a place, suitable people first, and a job for tonight only
- [x] T013 [US3] Check that the page shows rosters when jobs can't be read, and nothing new when jobs are off

## Phase 3: Job lists (US5, P1)

- [x] T014 [US5] Write tests for and build `GET /jobs` and `PUT /jobs/{raid type}`
- [x] T015 [US5] Build `web/src/pages/JobLists.tsx`: on or off, add, change, reorder and remove, starting from an empty list
- [x] T016 [US5] Add **Use the new list** on a night, keeping people on jobs that still exist
- [x] T017 [US5] Add setting up jobs to `docs/new-raid.md`

**Checkpoint**: first release. Everything is off until an officer turns a raid on.

## Phase 4: Share and remember (US6 and US7)

- [x] T018 [US6] Add **Copy jobs** for a raid or a boss, with names that can't ping anyone
- [x] T019 [US7] Prefer whoever had the job in the same raid's last night, with tests
- [ ] T020 Give the addon feature its rows, if 004 is being built by then. `jobRows` is ready for it
- [ ] T024 [US6] Post the jobs with the rosters: in the preview, as a second message, and in the out-of-date check, with tests for a night without jobs and for a half-finished post

## Phase 5: Finish

- [x] T021 Add browser tests for an officer filling jobs and a raider finding theirs, at phone and desktop sizes
- [x] T022 Update the officer guide, raider guide, help page and `docs/roadmap.md`
- [ ] T023 Run the checks in [quickstart.md](./quickstart.md), then use it on one real raid and count the changed suggestions

## Order

- T005 to T009 need T001 and T002. T010 to T013 need T006, T007 and T009.
- Phase 3 comes before the first release, because there are no jobs until an officer adds them.
- T024 waits for the first real roster post (007, T008).
