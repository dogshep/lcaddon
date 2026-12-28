# Tasks: A Raid Page That Stays Still

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. Merging this plan approves the list.

## Part 1: The frame (US1, US2, US3, US4)

- [ ] T001 [US2] Write tests for `nightLine` with every row of the table in the spec, then build it and `web/src/parts/StatusLine.tsx`
- [ ] T002 [US1] Build the frame in `web/src/pages/Night.tsx`, with the logo and **Help** in the title line
- [ ] T003 [US1] Put the lists on the right, each remembering how far it was scrolled
- [ ] T004 [US4] Make Rosters the first tab on narrow screens, and let the page scroll when there is little room
- [ ] T005 [US3] Open tools, posting, copying, finishing, last rosters and split changes on the right
- [ ] T006 [US3] Open a person's details and who could tank or heal on the right
- [ ] T007 Add browser tests: nothing moves in story 1, every tool and warning of today is there, and nothing is cut off at 360 by 640, sideways or with four raids
- [ ] T008 Update the officer guide, the raider guide and the addon guide, and release part 1 after the raid on December 29

## Part 2: Raiders and search (US5)

- [ ] T009 [US5] Build `web/src/parts/YourRaid.tsx` and its line, with tests for no signup, two people who fit and a browser that can't remember
- [ ] T010 [US5] Replace both searches with one, with tests for people, items and no match
- [ ] T011 Update both guides and release part 2

## Order

- Each part is one pull request. Part 2 needs part 1.
