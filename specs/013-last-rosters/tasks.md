# Tasks: Last Rosters

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: The last rosters (US1)

- [ ] T001 [US1] Write tests for which nights are chosen: Tuesday, Thursday, a skipped week, another raid size, later nights, and nights without saved rosters. Then build `api/src/nights/earlier.ts`
- [ ] T002 [US1] Write a test for the picture's content without the X and "Open for pugs", then add it to `shared/src/roster-post.ts`
- [ ] T003 [US1] Add `GET nights/{id}/earlier` for officers, with tests that raiders are refused and that one failed picture doesn't stop the other
- [ ] T004 [US1] Build `web/src/parts/LastRosters.tsx` and its button, for a computer and a phone

## Phase 2: Missing and new people (US2)

- [ ] T005 [US2] Write tests for `comparePeople`: cancelled, not signed up, new, and the same person on both nights. Then build it and show the two lines

## Phase 3: Release

- [ ] T006 Add a browser test that opens the last rosters on a third night, on a computer and a phone
- [ ] T007 Update `docs/officer-guide.md` and `docs/roadmap.md`
- [ ] T008 After release, check it on the first real night that has an earlier one

## Order

- Phase 2 needs Phase 1. Both are released together.
