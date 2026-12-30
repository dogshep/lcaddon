# Tasks: Switch Loot Rules After Posting

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included. Work starts when Shep approves this list.

- [x] T001 Read what Raid-Helper's edit call takes, and note it in `plan.md`
- [ ] T002 [US1] Write tests for the loot line: replaced, added, already right, text changed by hand, and a signup the planner didn't post. Then add the edit call to `api/src/setup/raid-helper-api.ts`
- [ ] T003 [US1] Write tests for switching to MS > OS: sheet set aside, a shared sheet untouched, locked, finished, two officers, and Raid-Helper down. Then build `api/src/nights/loot-rule.ts` and its route
- [ ] T004 [US2] Write tests for switching back: the old sheet, another night's, a pasted link, a new one, and never two new ones. Then build it
- [ ] T005 [US1] Update the roster post after a switch, with tests
- [ ] T006 [US1] Add the form under **More**, the header's wording, the **Reserves** wording and **Try again**
- [ ] T007 Rename **No sheet** when creating a night, and put the rule in its signup
- [ ] T008 [US1] Accept Gargul loot that names a sheet set aside, and test that the addon's text has no reserves
- [ ] T009 Add browser tests on a computer and a phone
- [ ] T010 Update `docs/officer-guide.md`, `docs/raider-guide.md` and `docs/roadmap.md`
- [ ] T011 After release, Shep switches a test night both ways and checks the signup in Discord, before a real night is switched
