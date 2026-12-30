# Tasks: Loot Names, Icons and Rolls

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included. Shep approved this list on 2026-12-29.

- [x] T001 [US1] Write tests for reading an item: a good answer, a bad one, an unknown number and no answer. Then build `api/src/imports/wowhead.ts`
- [x] T002 [US1] Write tests that each item is looked up once, that a failure is tried again after an hour, and that loot shows without Wowhead. Then build `api/src/nights/items.ts` and use it in `lootView` and the raid page
- [x] T003 [US1] Show the icon, name and quality color in `ItemName`, and allow the images in `web/public/staticwebapp.config.json`
- [x] T004 [US2] Write tests for the Detailed format, with made-up people: MS, OS, no roll type, disenchanted, an unreadable award and a realm. Then change `shared/src/loot/gargul.ts`
- [x] T005 [US2] Save `roll`, show **MS** and **OS**, and replace the **Off-spec** box with **Roll** in the form
- [x] T006 [US2] Write tests for adding roll types to saved loot, then add it to the check
- [x] T007 Add the **Roll** column to the Google Sheet's **Loot** tab
- [x] T008 Extend the browser tests for loot, on a computer and a phone
- [x] T009 Update `docs/officer-guide.md`, `docs/raider-guide.md` and `docs/roadmap.md`
