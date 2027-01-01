# Implementation Plan: Discord names

**Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

The planner already knows most people by a one-way code of their Discord ID. Making the same code for every server member finds their names exactly. Officers set the rest.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added. The reminder's bot (028) reads the member list.

**Storage**: one new record for the guild, `discord-links`: `{ [personId]: memberCode | null }`, where `null` means "Not in our Discord".

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. Its own officer page, one choice per person. |
| III. No Accounts for Raiders | Pass. Raiders link nothing. |
| IV. Officers Decide | Pass. A likely match is only offered. |
| V. Raid Night Must Not Break | Pass. Only this page needs Discord. |
| VI. Public Code, Private Guild Data | Pass. No ID or name is saved. Tests use made-up people. |

## How it works

1. **Members**: `api/src/setup/discord-bot.ts` gets a read of all members, without bots.
2. **Matching**: `shared/src/discord-names.ts` decides each row: exact, set, not set (with a likely match) or not in Discord.
3. **Calls**: `GET discord-names` and `PUT discord-names/{person}`, both `officer`. The browser picks by member code, so it is never sent an ID.
4. **Attendance**: `joinByName` takes an officer's pick before it compares names.
5. **Page**: `web/src/pages/Names.tsx`, in the officer menu, with a search box.
6. **Reminder**: the bot reads the member list and makes each member's code, so a pick leads to the account without an ID being saved. `api/src/setup/reminder.ts` counts picks for hand-added signups.
7. **Help**: `docs/officer-guide.md` says how to use it.

## Risks

| Risk | Plan |
| --- | --- |
| A wrong pick merges two people's attendance | Only an officer picks. Removing the pick splits them again, because nothing saved on a night changes. |
