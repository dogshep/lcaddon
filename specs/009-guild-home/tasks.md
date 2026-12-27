# Tasks: Guild Home Page

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [contracts/api.md](./contracts/api.md)

**Tests**: included.

`[P]` means the task can run beside others. `[US1]` names the user story. No task starts until Shep approves this list.

## Phase 1: Move the raid tools (US3)

- [x] T001 [US3] Rename `web/src/pages/Home.tsx` to `RaidTools.tsx` and serve it at `/raids`
- [x] T002 [US3] Open `/raids` from an officer link, from every **All raid nights** link and after deleting a night
- [x] T003 [US3] Update the browser tests that start on the front page

## Phase 2: Home page (US1)

- [x] T004 [P] [US1] Write tests for which nights are upcoming, then build `shared/src/upcoming.ts`
- [x] T005 [US1] Write a test that compares the whole reply, then build `GET /home` in `api/src/home.ts`
- [x] T006 [US1] Build `web/src/pages/Home.tsx` with the logo, upcoming raids, **Loot**, **How to join** and the note about Discord invites
- [x] T007 [US3] Show **Raid tools** on it in a browser with an officer link

## Phase 3: Guild links (US2)

- [x] T008 [US2] Write tests for saving links: order, limits, refused addresses, outdated versions and the activity sentence
- [x] T009 [US2] Save links in `api/src/settings.ts` and send them with `GET /home`
- [x] T010 [US2] Build `web/src/parts/GuildLinks.tsx` in Settings, and show the links on the home page

## Phase 4: Trophy case (US4)

- [x] T011 [US4] Write tests for saving trophies: order, limits, refused values, outdated versions and the activity sentence
- [x] T012 [US4] Build `api/src/trophies.ts` and its calls, and send trophies with `GET /home`
- [x] T013 [US4] Build `web/src/parts/Trophies.tsx` in Settings, and the trophy case on the home page

## Phase 5: Release

- [x] T014 Add browser tests for a raider and an officer on the home page, on a computer and a phone
- [x] T015 Update `docs/officer-guide.md`, `docs/raider-guide.md`, `README.md` and the site's title
- [ ] T016 After release, an officer adds Warcraft Logs and the speed runs in Settings and deletes the test nights

## Order

- Phase 1 comes first and is released together with Phase 2, so the raid tools are never without a way in.
- Phases 3 and 4 need T005 and T006.
