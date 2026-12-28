# Tasks: Armory Links

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included.

`[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: The link (US1)

- [ ] T001 [US1] Write tests for `armoryLink` and `armoryName`: two names, one name, accents, extra spaces, and the order of names. Then build `shared/src/armory.ts`
- [ ] T002 [US1] Send `characters` to everyone, with a test that a raider's reply has the names of people on that night only and no other officer field
- [ ] T003 [US1] Link names in the raids, "Not in a raid", "Signups and reserves" and "Reserved but not signed up"
- [ ] T004 [US1] Link winners in a night's loot and on the Loot page

## Phase 2: Officers (US2)

- [ ] T005 [US2] Add the icon beside people an officer can select, on a computer and a phone

## Phase 3: Release

- [ ] T006 Add a browser test that opens the links as a raider and as an officer, checking only the address, on a computer and a phone
- [ ] T007 Update `docs/raider-guide.md`, `docs/officer-guide.md` and `docs/roadmap.md`
- [ ] T008 After release, open a few real people's armory from a real night

## Order

- Phase 2 needs Phase 1. Both are released together.
