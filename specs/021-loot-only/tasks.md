# Tasks: Record Loot Only

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. Shep approved this list on 2026-12-29.

- [x] T001 [US1] Write tests for `POST loot`: a new record, the same raid and date again, a later date, an unknown raid, refused without an officer link, and the activity log. Then build it in `api/src/nights/loot.ts`
- [x] T002 [US1] Write one test that a loot-only record is in none of the places in FR-001, then leave it out of each
- [x] T003 [US1] Write tests for the day rule, with dates, with times, and with a Hyjal night on the same day. Then change `shared/src/loot/loot.ts`
- [x] T004 [US1] Write tests that known people are found by in-game name and can be picked, then add them to the check and the winner lists
- [x] T005 [US1] Add **Record loot only** and its form (`web/src/parts/RecordLoot.tsx`) to `web/src/pages/Loot.tsx`, with the link to a planned night
- [x] T006 [US2] Build `web/src/parts/LootOnly.tsx` with changing, removing and deleting
- [x] T007 Add a browser test that records loot, corrects it and deletes it, on a computer and a phone, and checks that raiders see no button
- [x] T008 Update `docs/officer-guide.md` and `docs/roadmap.md`
