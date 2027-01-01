# Last Call Raid Tools

A simple raid planner for one WoW Forever guild. It reads signups from Raid-Helper and soft
reserves from softres.it, splits people into balanced raids, and shows everything on one page. The site opens on a home page for the
whole guild.

**Status:** online. The [roadmap](docs/roadmap.md) says how far each feature is.

- [Raider guide](docs/raider-guide.md) and [officer guide](docs/officer-guide.md), which are also the site's Help page
- [Azure setup steps](docs/azure-setup.md) and [Google Sheet setup steps](docs/google-sheet-setup.md)
- [Addon guide](docs/addon.md) and [CurseForge steps](docs/curseforge.md)
- [Upkeep](docs/upkeep.md): costs, alerts and what to do when something breaks
- [Roadmap](docs/roadmap.md)
- [First feature spec](specs/001-raid-night-planner/spec.md) and [task list](specs/001-raid-night-planner/tasks.md)
- [Project rules](.specify/memory/constitution.md) and [notes for Claude](CLAUDE.md)

## Try it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open <http://localhost:5173/officer#key=local> and paste your Raid-Helper and softres.it links.
Local raid nights disappear when you stop the program.

You can change how it runs with environment variables:

- `SAMPLE=1` uses made-up signups and reserves. Any valid-looking links work, such as
  `900000000000000001` and `Ab12Cd34`.
- `OFFICER_KEY` changes the shared officer key from `local`.
- `STORAGE_CONNECTION` saves to Azure Table Storage, or to its emulator (`npx azurite-table`).

## Check a change

```
npm run check
npm test
npm run e2e
```

These check formatting and types, run the tests, and try the page in a browser. The browser tests
need `npx playwright install chromium` once.

## Where things are

- `shared/`: raid rules, matching and the splitter
- `api/`: imports, storage, officer links, Google Sheets, and posting to Discord
- `web/`: the page
- `addon/`: the in-game addon
- `e2e/`: browser tests

Never commit officer links, keys, rosters or softres.it exports. This repository is public.

This project uses [GitHub Spec Kit](https://github.github.com/spec-kit/) and is built with AI
assistance as a way to learn the process in public.
