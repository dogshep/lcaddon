# Notes for Claude

The raid planner for one WoW Forever guild. Start with the [README](README.md) for commands and the
[project rules](.specify/memory/constitution.md), which win over this file.

## Rules that are easy to miss

- Merging to `main` releases to the live site.
- New features and big changes wait until Shep approves their spec, plan and tasks in `specs/`. Small
  changes, fixes and cleanups don't need a spec.
- The repository is public. Never commit keys, officer links, rosters or exports. Tests use made-up
  people, and no test calls a real site.

## Where code goes

- `addon`: the in-game addon, in Lua. `docs/addon.md` says how it is used.
- `shared/src`: every raid rule. The page and the server run the same code, so a rule is never
  written twice.
- `shared/src/game-data`: raids, classes and buffs. A new raid is a new entry here, not new code.
- `api/src/router.ts`: every call the site can make, marked `anyone` or `officer`.
- `api/src/nights`: one raid night. `records.ts` says what is stored, `view.ts` builds what the page
  gets, and the other files each hold one kind of change.
- `api/src/imports`: reading Raid-Helper and softres.it. `api/src/setup`: posting to Discord.
- `web/src/pages`: one file per page. `web/src/parts`: pieces of pages.
  Something new on the raid page goes in one of its lists (`NightLists`) or under **More**, not in a
  new section. Warnings go in `night-line.ts`. Nothing on that page may move what is already there.

## Habits to keep

- Check what an officer sends with `check`, and what another site sends with `parse`, both in
  `api/src/shapes.ts`.
- Throw `UserError` for problems people should see. Say what to do next in plain words.
- Every change an officer makes calls `s.did(...)` for the activity log. A test fails without it.
- Save with the `version` that was read, or with `update`, so two officers can't overwrite each other.
- After a change to a night, call `writeTab` so the Google Sheet follows.
- When what officers or raiders see changes, update `docs/officer-guide.md` or `docs/raider-guide.md`.
  They are also the site's Help page.
- Comments say why, not what.

Run `npm run check`, `npm test` and `npm run e2e` before opening a pull request. After a change in
`addon`, also run `npm run addon:test` (needs `lua5.1` and `lua-check`).
