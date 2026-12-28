# Tasks: Soft Reserves Table

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. No task starts until Shep approves this list and the raid on December 29, 2026 is over.

## Phase 1: The table (US1)

- [ ] T001 [US1] Write tests for `reserveRows`: two raids, no rosters yet, an item reserved twice by one person, someone not coming, someone in two raids, unmatched characters, and raids with different sheets. Then build it in `shared/src/reserve-table.ts`
- [ ] T002 [US1] Build `web/src/parts/ReservesTable.tsx` and show it on the raid page, for a computer and a phone
- [ ] T003 [US1] Leave people who aren't coming out of "Wanted by more than one person" in `web/src/parts/RaidCard.tsx`, with a test

## Phase 2: Search and sort (US2)

- [ ] T004 [US2] Add the search, the sortable column titles and the button for all items
- [ ] T005 [US2] Add a browser test that searches, sorts both ways and moves a person, on a computer and a phone

## Phase 3: Keep it current (US3)

- [ ] T006 [US3] Change the test for reading at most once a minute to the new limit, then change `api/src/nights/refresh.ts`
- [ ] T007 [US3] Refresh every minute and when the tab is shown again in `web/src/pages/Night.tsx`, with a browser test

## Phase 4: Release

- [ ] T008 Update `docs/officer-guide.md`, `docs/raider-guide.md` and `docs/roadmap.md`
- [ ] T009 After release, change a reserve on a real test sheet and time how long it takes to show
- [ ] T010 A week after release, check that the Azure bill is still $0

## Order

- Phase 2 needs Phase 1. Phase 3 can be built on its own. All three are released together.
