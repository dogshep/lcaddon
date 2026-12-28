# Tasks: Shorter Raid Page

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. Merging this plan approves the list. Shep decided on December 28 that parts can be released before the raid on December 29.

## Part 1: The box and the top (US1, US2)

- [x] T001 [US2] Write tests for `nextStep` with every row of the table in the spec, then build it
- [x] T002 [US2] Build `web/src/parts/MoreMenu.tsx` and use both in `web/src/parts/NightHeader.tsx`
- [x] T003 [US2] Open the forms of `web/src/parts/Tools.tsx` one at a time above the rosters
- [x] T004 [US1] Build `web/src/parts/NightLists.tsx` with the four lists, and move boss jobs into it
- [x] T005 [US1] Keep the buttons on screen, clear of the "unsaved changes" bar
- [x] T006 Add browser tests on a computer and a phone: every tool of today is reachable, unsaved jobs and loot survive a switch, and the buttons are on screen at the top, middle and bottom of the page
- [x] T007 Look for the old places in messages, `docs/officer-guide.md`, `docs/raider-guide.md` and `docs/addon.md`, and correct them
- [x] T008 Release part 1

## Part 2: Tighter rosters (US3)

- [x] T009 [US3] Turn the raid's numbers into a sentence and make the rows lower in `web/src/parts/RaidCard.tsx`. Make an empty "Not in a raid" one line
- [x] T010 [US3] Mark tier pieces in `web/src/parts/ReservesTable.tsx` and remove "Wanted by more than one person" from the raid cards
- [x] T011 [US3] Show one raid at a time on a phone, with a browser test that moves a person between raids
- [x] T012 Measure the page against SC-001, update the guides and release part 2

## Part 3: Raiders and search (US4, US5)

Moved to [016](../016-still-raid-page/tasks.md), which changes where they go.

- [ ] T013 [US4] Build `web/src/parts/YourRaid.tsx`, with tests for no signup, two people who fit and a browser that can't remember
- [ ] T014 [US5] Replace both searches with one, with tests for people, items and no match
- [ ] T015 Update both guides and release part 3

## Order

- Each part is one pull request. Part 2 needs part 1, because boss jobs leave the raid cards there. Part 3 needs both.
