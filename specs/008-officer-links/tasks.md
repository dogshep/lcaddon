# Tasks: Officer Links and Activity Log

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Tests**: included. Losing access is the worst failure, so those tests come first.

`[P]` means the task can run beside others. `[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: Foundation

- [ ] T001 Write tests for who a key belongs to, including the shared link on, off and replaced earlier, and the way back in through Azure
- [ ] T002 Build `whoIs` in `api/src/auth/officer.ts` and pass the officer to every route
- [ ] T003 [P] Add reading a page of records, newest first, to `api/src/storage/`

## Phase 2: Links (US1, US3 and US4)

- [ ] T004 [US1] Write tests for adding, replacing and removing officers, same names and the last officer
- [ ] T005 [US1] Build `api/src/auth/officers.ts` and its routes
- [ ] T006 [US1] Ask shared-link users for their name on the front page
- [ ] T007 [US3] Build the officer list in Settings, with copy, replace and remove
- [ ] T008 [US4] Add turning off the shared link, showing who has their own first

## Phase 3: Activity (US2)

- [ ] T009 [US2] Write tests for each kind of entry, private data staying out, and a failed entry not blocking a change
- [ ] T010 [US2] Build `api/src/activity.ts` and give every change its sentence
- [ ] T011 [US2] Build `web/src/pages/Activity.tsx`, and link it from the front page and each raid night
- [ ] T012 [US2] Delete entries older than 12 months

## Phase 4: Release

- [ ] T013 Add browser tests for getting a link, removing an officer and reading Activity
- [ ] T014 Update `docs/officer-guide.md`, `docs/azure-setup.md` and `README.md`, including the way back in
- [ ] T015 After release, each officer gets their own link, then Shep turns off the shared one

## Order

- Phases 2 and 3 need Phase 1. They are released together, so the log has names from its first day.
- T015 has no deadline. The shared link works until then.
