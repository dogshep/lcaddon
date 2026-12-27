# Implementation Plan: Guild Home Page

**Branch**: `009-guild-home` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

The site's address opens a page for the whole guild. Today's front page moves to `/raids`. One new call, open to anyone, sends the upcoming nights and the guild's links.

## Technical Context

**Language/Version**: TypeScript on Node.js 22 and React, as today

**Primary Dependencies**: none added

**Storage**: Azure Table Storage. The guild settings record gains a list of links

**Testing**: Vitest for the call and the links, Playwright for the pages on a computer and a phone

**Target Platform**: Azure Static Web Apps, as today

**Project Type**: Web application

**Performance Goals**: the page opens as fast as today's front page

**Constraints**: every address already shared keeps working, and no added monthly cost

**Scale/Scope**: about 5 upcoming nights and up to 12 links

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. Each raid night still has one page. The home page adds no step, because raid links and officer links open where they did. |
| II. Keep the Tools People Know | Pass. The page links to Raid-Helper, softres.it, Discord and Warcraft Logs, and copies none of them. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Officers choose the links. |
| V. Raid Night Must Not Break | Pass. The page reads only what is already saved, so another site being down does not affect it. |
| VI. Public Code, Private Guild Data | Pass. The links are saved in settings, not in the code. |
| VII. Game Content Is Data | Not affected. |

## How it works

1. **Addresses**: `/` is the home page and `/raids` is today's front page. `/officer#key=…` saves the key and opens `/raids`. Nothing else moves.
2. **The call**: `GET /home` picks named fields from each night, so a field added to nights later is not sent by accident. See [the contract](./contracts/api.md).
3. **Which nights**: a rule in `shared/src` takes the nights and the time and returns the upcoming ones, soonest first.
4. **Links**: they are part of the guild settings, saved with the version that was read, like the rest of Settings.
5. **Header**: the home page shows the large logo in place of the thin bar at the top. Other pages keep the bar, and its logo leads home.
6. **All raid nights**: the links on officer pages change from `/` to `/raids`. Deleting a night also ends there.
7. **Weekly raids**: today's front page posts anything due when an officer opens it. That moves to `/raids` with the rest.

## Project Structure

```text
shared/src/upcoming.ts           # which nights are upcoming
api/src/home.ts                  # what the home page gets
api/src/router.ts                # GET /home, open to anyone
api/src/settings.ts              # saves the links and logs the change
web/src/pages/Home.tsx           # the new home page
web/src/pages/RaidTools.tsx      # today's Home.tsx, renamed
web/src/parts/GuildLinks.tsx     # the links in Settings
web/src/main.tsx                 # addresses and the header
```

## Risks

| Risk | Plan |
| --- | --- |
| The open call sends something private | It builds its reply from named fields, and a test compares the whole reply. |
| A link runs code when selected | Only `https://` addresses are saved, checked on the server. |
| The Discord invite is misused by a stranger | Any officer can replace it in Settings, and Discord can cancel the old invite. |
| Test nights show to everyone | The officer guide says so, and Shep deletes the December test nights before sharing the address. |
| The loot history change also touches the front page | That change goes in first, and this branch starts from it. |

## Complexity Tracking

No violations.
