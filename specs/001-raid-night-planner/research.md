# Research: Raid Night Planner

Checked on 2026-12-26.

## 1. Reading signups from Raid-Helper

- **Decision**: read `https://raid-helper.xyz/api/v4/events/{eventId}`, taking the ID from the pasted link.
- **Rationale**: a real WoW Forever event with two signups loaded with no key and no Premium. It gives the start time and, for each signup, the display name, Discord user ID, spec, role group, order and status.
- **What to handle**:
  - `className` is Tank, Melee, Ranged, Healer, Late, Bench, Tentative or Absence, not a WoW class. The class comes from the spec.
  - Two classes can share a spec name. The template lists `Protection`, `Protection1`, `Holy`, `Holy1`, `Restoration` and `Restoration1`. From their order and icons, the "1" versions look like Paladin, Paladin and Shaman. T011 confirms this with test signups.
  - The name is a Discord nickname, not a character name.
- **Alternatives**: webhooks need Premium. A Discord bot adds a service to run.

## 2. Reading reserves from softres.it

- **Decision**: read `https://softres.it/api/raid/{sheetId}/csv`. Accept the same CSV pasted by hand as the backup.
- **Rationale**: a real Hyjal Summit sheet loaded with no login: 11 people and 21 reserves. Columns are `Item, ItemId, From, Name, DiscordId, DiscordUsername, Class, Spec, Note, Date, Plus`.
- **What to handle**: the address is not publicly documented and may change. Refreshes are limited to once a minute per night to be polite. One of the 11 people had no Discord ID. A new sheet with no reserves sends no readable CSV, so the tool then checks `https://softres.it/api/raid/{sheetId}` and accepts the sheet only if its list of reserves is really empty.
- **Alternatives**: the Gargul export also loads, but has no Discord ID or spec.

## 3. Matching signups to reserves

- **Decision**: match by Discord user ID, then by a match an officer saved earlier, then ask an officer.
- **Rationale**: both sources carry the same kind of ID, and names differ between them.
- **Not yet proven**: the test event and test sheet had no people in common. T021 checks a night where they do.

## 4. Hosting

- **Decision**: Azure Static Web Apps with its built-in functions on Node.js 22, starting on the free plan.
- **Rationale**: it serves the page and the API together, includes [100 GB of traffic a month](https://learn.microsoft.com/en-us/azure/static-web-apps/quotas), and [supports Node.js 22](https://learn.microsoft.com/azure/static-web-apps/languages-runtimes).
- **What to handle**: [built-in functions only run when called](https://learn.microsoft.com/en-us/azure/static-web-apps/apis-functions), so data refreshes when someone opens the page or presses Refresh.

## 5. Storage

- **Decision**: Azure Table Storage.
- **Rationale**: a guild's data is small, it is always awake, and each saved record has a version that stops two officers overwriting each other. Cost is expected to be well under a few dollars a month. Confirm the price for the chosen region during setup.
- **Alternatives**:
  - Azure SQL's free database [pauses after 15 idle minutes](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier), which would make the first visit slow. It is a good fallback if loot history needs heavier reporting.
  - Google Sheets is easy to break by hand and needs a Google service account.

## 6. Language

- **Decision**: TypeScript everywhere, with React for the page.
- **Rationale**: Shep has no preference. One language lets the page and the API share the splitter and its rules.

## 7. Splitting

- **Decision**: a small rule-based search written for this tool. It places saved and pinned people first, then tanks and healers, then everyone else, and then tries swaps that improve the score.
- **Rationale**: with at most a few hundred characters, this is fast, repeatable and easy to explain to officers.
- **Alternatives**: a general solver library is harder to explain. An AI model would not give the same answer every time.

## 8. Officer access

- **Decision**: one long random officer link for the guild. The secret sits after `#` in the link, so browsers do not send it in page requests. Only its hash is stored.
- **Rationale**: Shep asked for a private link and no login.
- **Risk**: anyone who gets the link can edit. Officers can replace it at any time.

## 9. Buff list

- **Decision**: start from [this WoW Forever raid buff guide](https://warcraftmaps.com/guides/raid-buffs), stored as data that can be edited.
- **Risk**: it is a fan guide. An officer reviews the list before the first real split.
