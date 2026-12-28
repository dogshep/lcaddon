# Tasks: Anchors

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. Shep approved this list on 2026-12-28.

## Phase 1: Spread (US2)

- [x] T001 [US2] Write split tests: an even total, even by role, higher goals first, loot after, pinned and saved anchors, alts, no effect on who plays, and the same result as today without anchors. Then add the goal to `shared/src/split/score.ts`

## Phase 2: The list (US1, US3)

- [x] T002 [US1] Write tests for `PUT /anchors`: add, remove, two officers at once, refused without an officer link, and a log entry without a name. Then build it and give the anchors to the splitter
- [x] T003 [US3] Send `anchors` to officers only. Test that a raider's replies, the Google Sheet rows, the Discord post and the addon text are the same with and without a mark
- [x] T004 [US1] Add **Spread anchors across raids** to `web/src/parts/Tools.tsx`

## Phase 3: Release

- [x] T005 Add a browser test that adds an anchor, splits, and checks that a raider's page shows nothing, on a computer and a phone
- [x] T006 Update `docs/officer-guide.md`, `docs/roadmap.md`, the goal order in `specs/001-raid-night-planner/spec.md` (FR-009) and its `contracts/api.md`
- [ ] T007 After release, officers choose the anchors

## Order

- Phase 2 needs Phase 1. All phases are released together.
