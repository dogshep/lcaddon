# Tasks: Backup Tanks and Healers

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: Remember (US1)

- [x] T001 [US1] Write tests for which specs are offered for each class and role, then build that rule in `shared/src/backups.ts`
- [x] T002 [US1] Write tests for `PUT /backups`: refused specs, two officers at once, another class kept, and the activity sentence. Then build it in `api/src/nights/people.ts`
- [x] T003 [US1] Send `backups` to officers only, with a test that a raider's reply has none
- [x] T004 [US1] Add "Can also play" to `web/src/parts/PickedBar.tsx`

## Phase 2: Suggest and switch (US2)

- [x] T005 [US2] Write tests for `whoCouldSwitch`: the order, lost buffs, a healer who can't be spared, both roles missing, and people who are cancelled, taken out, saved or pinned elsewhere. Then build it
- [x] T006 [US2] Build `web/src/parts/BackupList.tsx` with the **Switch** button and show it on each raid's card
- [x] T007 [US2] Keep an officer's switch out of "Changed since the rosters were locked", with a test

## Phase 3: Switch back (US3)

- [x] T008 [US3] Write tests for undoing a switch, including a later change in Raid-Helper and a kept alt mark, then build it
- [x] T009 [US3] Show what a switched person signed up as, and add the undo button to the bar

## Phase 4: Release

- [x] T010 Add a browser test that marks a backup, switches them and undoes it, on a computer and a phone
- [x] T011 Update `docs/officer-guide.md` and `docs/roadmap.md`
- [ ] T012 After release, officers mark the people who can tank or heal

## Order

- Phase 2 needs Phase 1. Phase 3 needs only today's code, but is released together with Phase 2, so every switch can be undone.
