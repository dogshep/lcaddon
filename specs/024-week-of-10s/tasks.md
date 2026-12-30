# Tasks: More People in 10-Player Raids

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included. Merging the plan approves this list.

- [ ] T001 [US1] Write tests for sharing people over a week: one night only, both nights, too few tanks or healers, a full week, uneven nights, one night being enough, second characters, tentative, pins, three nights and two raids on one night. Include the 200 trial weeks. Then build `shared/src/split/share-week.ts`
- [ ] T002 [US1] Write tests for the split call: other nights loaded and refreshed, saved rosters counted, other weeks and finished nights, Raid-Helper down, no other night changed, and Tuesday and Thursday the same as before. Then use it in `api/src/nights/rosters.ts`
- [ ] T003 [US2] Add each person's other nights to `view.officer`, with a test that raiders don't get them
- [ ] T004 [US2] Show the tag under **Not in a raid**, and the warning for a character in both nights
- [ ] T005 Add a browser test that splits Sunday and then Monday, on a computer and a phone
- [ ] T006 Update `docs/officer-guide.md` and `docs/roadmap.md`
- [ ] T007 After release, check the split on the first week with two real 10-player nights
