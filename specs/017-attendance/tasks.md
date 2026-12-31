# Tasks: Attendance

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. Shep approved this list on 2026-12-28.

## Phase 1: Record who was there (US2)

- [x] T001 [US2] Write tests for finishing with a fill-in from tonight and from an earlier night, their weekly save, and refusing someone unknown. Then accept fill-ins in `api/src/nights/lifecycle.ts`
- [x] T002 [US2] Write tests that correcting a finished night keeps its rosters, reserves and loot, updates the weekly saves and logs the names. Then build it
- [x] T003 [US2] Move the form to `web/src/parts/FinishNight.tsx`, and add **Someone filled in** and **Correct who raided**
- [x] T004 [US2] Send who raided only to officers, with a test of everything a raider receives

## Phase 2: The page (US1)

- [x] T005 [US1] Write tests for every line of the counting rules, nights without a Raid-Helper signup, two raids in one night, alts and joined names. Then build `shared/src/attendance.ts`
- [x] T006 [US1] Add `GET attendance` for officers, with a test that raiders are refused
- [x] T007 [US1] Build `web/src/pages/Attendance.tsx` for a computer and a phone, and link it from the raid tools

## Phase 3: Release

- [x] T008 Add a browser test that finishes a night with a no-show and a fill-in and reads them on the page, on a computer and a phone
- [x] T009 Update `docs/officer-guide.md` and `docs/roadmap.md`
- [x] T010 After release, check it with an officer on the first finished real night. Shep: "Raid attendance looks good" (2026-12-30)

## Phase 4: The addon (US3)

- [x] T011 [US3] After the December 29 check and the addon's loot part: agree the new line in `specs/004-in-game-addon/contracts/loot-text.md`, record who is there at each boss kill, and read it in the form

- [ ] T012 [US3] Fill in the first real raid from the addon

## Order

- Phase 1 comes first, because the page is only as right as what it reads. Phases 1 to 3 are released together.
- Phase 4 is a separate release.
