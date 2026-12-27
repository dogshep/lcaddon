# Tasks: Event Setup and Weekly Schedule

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md)

**Tests**: included. Posting twice is the worst failure, so those tests come first.

`[P]` means the task can run beside others. `[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: Prove it works

- [x] T001 Shep saves `RAID_HELPER_KEY` in Azure and picks a private test channel
- [x] T002 Create one real event and sheet in the test channel with the released Create button, answer the open points in [research.md](./research.md) and correct the plan

**Checkpoint**: stop and tell Shep if this needs Premium or the sheet can't be made.

## Phase 2: Foundation

- [x] T003 [P] Add the softres.it names in `shared/src/game-data/raids.ts`
- [x] T004 [P] Add the new records and types in `shared/src/types.ts` and `api/src/storage/store.ts`
- [x] T005 Add a fake Raid-Helper that can fail, stall or lose its reply, in `api/tests/`
- [x] T006 Build the Raid-Helper call in `api/src/setup/raid-helper-api.ts`, with a test that the key never reaches a reply, error or log

## Phase 3: One button (US1 and US2, P1)

- [x] T007 [US1] Write tests for a double press, a lost reply, a missing sheet and a missing key
- [x] T008 [US1] Build claim, post, save and recover in `api/src/setup/post-night.ts`
- [x] T009 [US2] Add sharing an earlier night's sheet
- [x] T010 [US1] Add Discord setup to `web/src/pages/Settings.tsx`
- [x] T011 [US1] Add Create with a preview to `web/src/pages/NewNight.tsx`, beside pasting links
- [ ] T012 [US1] Add browser tests (done), and run checks 1 to 4 and 9 in [quickstart.md](./quickstart.md) with the real service

**Checkpoint**: first release. Officers create each night with one button.

## Phase 4: Weekly schedule (US3 and US4, P2)

- [x] T013 [P] [US3] Write tests for due dates, clock changes, skipped dates, sheet sharing, matching raid names and running twice
- [x] T014 [US3] Build the due-date rules in `shared/src/schedule.ts`
- [x] T015 [US3] Build weekly raids and the check in `api/src/setup/schedule.ts`
- [x] T016 [US3] Build `web/src/pages/Schedule.tsx`
- [x] T017 [US5] Test that one new raid list entry, with and without a softres.it name, works in the form, the schedule and the split
- [x] T018 [US4] Show upcoming, failed and missed raids, and warn when checks stop
- [x] T019 [US3] Add `.github/workflows/schedule.yml`, printing only counts
- [ ] T020 [US3] Shep saves `SCHEDULE_KEY` in Azure and GitHub, and `SITE_URL` in GitHub
- [ ] T021 [US3] Run checks 5 to 8 in the test channel

## Phase 5: Go live

- [x] T022 [US5] Write the steps for adding a new raid in `docs/new-raid.md`
- [x] T023 Add the setup steps to `docs/azure-setup.md`
- [ ] T024 Move to the real channel, add Tuesday and Thursday with signups opening Friday at 6 PM Eastern, and turn them on with Shep's approval

## Order

- T002 needs the key, which is only in Azure, so it runs after Phase 3 is released. It comes before Phase 4,
  because it can change the plan.
- Phase 3 is useful on its own and is released first.
- Building starts from `main` after [PR 5](https://github.com/dogshep/lcaddon/pull/5) merges, because it changes the same files.
