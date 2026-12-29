# Tasks: Missing signups

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. Shep approved this list on 2026-12-29.

## Phase 1: Check first

- [ ] T001 [US2] Check that events and sheets from earlier weeks can still be read with their Discord users. Ask Shep to paste one tag in Discord on a computer and a phone. Moved after release: the planner has no event that old yet, and the message falls back to plain names

## Phase 2: Who is missing (US1, US4)

- [x] T002 [US1] Write tests for the rule: 2 of 4 weeks, skipped weeks, one finished week, raid size, two nights in a week, alts, joined names, and people who declined. Then build `shared/src/regulars.ts`
- [x] T003 [US1] Add `officer.missing`, with a test that a raider's reply doesn't have it
- [x] T004 [US4] Write tests for `PUT nights/{id}/unlisted`: off, on again, listed again after new raids, two officers at once, refused without an officer link, and the log. Then build it
- [x] T005 [US1] Build `web/src/parts/Missing.tsx` in Signups for a computer and a phone

## Phase 3: The message (US2)

- [x] T006 [US2] Write tests for both messages, with and without a signup link and with someone who can't be tagged. Then build `shared/src/nudge.ts`
- [x] T007 [US2] Write tests for `GET nights/{id}/tags`: finds people on this night, on an earlier one and on a sheet, stops when done, skips a site that fails, returns only who was asked for, saves and logs no ID, and refuses raiders. Then build it
- [x] T008 [US2] Add **Copy message** to both groups

## Phase 4: Everyone (US3)

- [x] T009 [US3] Move today's table to its own file, then add the **Everyone** tab with sorting and **Find**

## Phase 5: Release

- [x] T010 Add a browser test that finishes a night, opens the next one, copies both messages and finds a one-time raider under **Everyone**, on a computer and a phone
- [x] T011 Update `docs/officer-guide.md` and `docs/roadmap.md`
- [ ] T012 After release, check the list with an officer on the first night after a finished raid

## Order

- Phase 4 depends on nothing else and could be released first.
- If T001 fails, how to tag people is Shep's decision. The rest doesn't depend on it.
