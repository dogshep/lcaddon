# Implementation Plan: Armory Links

**Branch**: `011-armory-links` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

One shared rule turns a name into an armory address. The page uses it wherever it shows a person. Nothing is fetched from Blizzard and nothing new is stored.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: none. It uses the in-game names already saved for the addon.

## What was checked

Read on Blizzard's site on 2026-12-28:

| Question | Answer |
| --- | --- |
| A character's page | `https://worldofwarcraft.blizzard.com/en-us/forever/us/armory/character/first-last`, in lowercase and without a realm |
| Accents | Kept: the armory's own links write ö as `%C3%B6` |
| Searching by one name | `https://worldofwarcraft.blizzard.com/en-us/forever/us/armory?q=first` lists every match |
| A name that doesn't exist | A page saying "500: Internal Server Error" |

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. No new page, setting or step. |
| II. Keep the Tools People Know | Pass. It opens Blizzard's own armory. |
| III. No Accounts for Raiders | Pass. The armory needs no login to view others. |
| IV. Officers Decide | Pass. Nothing is changed for anyone. |
| V. Raid Night Must Not Break | Pass. The planner never waits for the armory. |
| VI. Public Code, Private Guild Data | Pass. Names stay in storage, and tests use made-up people. |
| VII. Game Content Is Data | Pass. The address is in one place. |

## How it works

1. **Address**: `armoryLink(name)` in `shared/src/armory.ts` returns the character's page for a first and last name, and the search for a single word.
2. **Which name**: `armoryName(person, saved)` beside it uses `inGameName`, then the softres.it character, then the signup name.
3. **Sending names**: `characters` moves out of the officer part of the night's view, still limited to people on that night. The notes, backups and other officer fields stay where they are.
4. **Raiders, and finished nights**: the name in `PersonLine` is the link.
5. **Officers on open and locked nights**: a row there is a button, and a link can't sit inside a button. The icon goes next to the button, in the same list item, labelled "Armory of" and the name.
6. **Loot**: winners are linked by the character on the award.

## Project Structure

```text
shared/src/armory.ts          # the address, and which name to use
shared/src/view.ts            # characters, now for everyone
api/src/nights/view.ts        # sends them
web/src/parts/ArmoryLink.tsx  # the linked name and the icon
web/src/parts/RaidCard.tsx    # raid rows
web/src/parts/Signups.tsx     # signups, and who reserved without signing up
web/src/parts/Loot.tsx        # winners on a night
web/src/pages/Night.tsx       # "Not in a raid"
web/src/pages/Loot.tsx        # winners in the loot history
```

## Risks

| Risk | Plan |
| --- | --- |
| The icon gets in the way of moving people | The existing browser tests for moving must pass unchanged, and a new one covers the icon on a phone. |
| Officer-only data reaches raiders along with the names | A test compares what a raider receives. |
| Blizzard changes the address | It is in one file. |

## Complexity Tracking

No violations.
