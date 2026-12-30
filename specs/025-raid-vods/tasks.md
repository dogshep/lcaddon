# Tasks: Raid VODs

**Input**: [plan.md](./plan.md), [spec.md](./spec.md)

**Tests**: included. Shep approved this list on 2026-12-30.

- [x] T001 [US1] Write tests for reading links: each accepted form, extra parts such as a start time, playlists, channels, other sites, look-alike addresses and plain text. Then build `shared/src/vods.ts`
- [x] T002 [US1] Write tests for adding and removing: a signed-up person, a typed name, the same video twice, two at once, a finished night, a loot-only record, refused without an officer link, and the activity log. Then build `api/src/nights/vods.ts` and its two calls
- [x] T003 [US1] Write a test that everything a raider can get is the same with and without VODs. Then add them to `view.officer`
- [x] T004 [US1] Remove a night's VODs with the night, with a test
- [x] T005 [US1] Build `web/src/parts/Vods.tsx` and its item under **More**
- [x] T006 [US1] Add a browser test that adds, opens and removes a VOD on a computer and a phone, and checks that raiders see nothing
- [x] T007 Update `docs/officer-guide.md` and `docs/roadmap.md`
