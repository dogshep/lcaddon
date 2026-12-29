# Tasks: Missing signups

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. No code is written until Shep approves this list.

## Phase 1: Check first

- [ ] T001 [US2] Check that events and sheets from earlier weeks can still be read with their Discord users. Ask Shep to paste one tag in Discord on a computer and a phone

## Phase 2: Who is missing (US1, US4)

- [ ] T002 [US1] Write tests for the rule: 2 of 4 weeks, skipped weeks, one finished week, raid size, two nights in a week, alts, joined names, and people who declined. Then build `shared/src/regulars.ts`
- [ ] T003 [US1] Add `officer.missing`, with a test that a raider's reply doesn't have it
- [ ] T004 [US4] Write tests for `PUT unlisted`: off, on again, listed again after new raids, two officers at once, refused without an officer link, and the log. Then build it
- [ ] T005 [US1] Build `web/src/parts/Missing.tsx` in Signups for a computer and a phone

## Phase 3: The message (US2)

- [ ] T006 [US2] Write tests for both messages, with and without a signup link and with someone who can't be tagged. Then build `shared/src/nudge.ts`
- [ ] T007 [US2] Write tests for `POST nights/{id}/tags`: finds people on this night, on an earlier one and on a sheet, stops when done, skips a site that fails, returns only who was asked for, saves and logs no ID, and refuses raiders. Then build it
- [ ] T008 [US2] Add **Copy message** to both groups

## Phase 4: Everyone (US3)

- [ ] T009 [US3] Move today's table to its own file, then add the **Everyone** tab with sorting and **Find**

## Phase 5: Release

- [ ] T010 Add a browser test that finishes a night, opens the next one, copies both messages and finds a one-time raider under **Everyone**, on a computer and a phone
- [ ] T011 Update `docs/officer-guide.md` and `docs/roadmap.md`
- [ ] T012 After release, check the list with an officer on the first night after a finished raid

## Order

- Phase 4 depends on nothing else and could be released first.
- If T001 fails, Phase 3 waits for Shep's decision. The rest doesn't.
