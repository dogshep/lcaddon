# Implementation Plan: Loot History

**Branch**: `002-loot-history` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

Officers paste Gargul's export on the raid night's page. Each night keeps its awards, and a Loot page searches them. Splits stay as they are.

## Technical Context

**Language/Version**: TypeScript on Node.js 22, as today

**Primary Dependencies**: none added. Browsers and Node can already unpack the softres.it result

**Storage**: Azure Table Storage, with one new kind of record per night ([data model](./data-model.md))

**Testing**: Vitest for reading exports, matching and merging, Playwright for the pages

**Target Platform**: Azure Static Web Apps, as today

**Project Type**: Web application

**Performance Goals**: the Loot page opens in under 2 seconds with a year of loot

**Constraints**: splits don't change, and no added monthly cost

**Scale/Scope**: about 150 nights and 5,000 awards a year

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. A night's loot is on its page. One new page, Loot, for looking across nights. Nothing new for raiders to do. |
| II. Keep the Tools People Know | Pass. Loot is still handed out in Gargul. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Nothing is saved before the check, and unknown names are asked. |
| V. Raid Night Must Not Break | Pass. Pasting is by hand already, and awards can be typed in. |
| VI. Public Code, Private Guild Data | Pass. Awards are only in the database. The guild's sample export stays out of the repository. |
| VII. Game Content Is Data | Pass. Item names are data, and unknown items still work. |

## How it works

1. **Reading**: `gargul.ts` turns either export into the same list, plus what it left out.
2. **Checking**: `loot.ts` picks this night's awards, matches winners and merges with what is saved. It runs in the browser for the check and on the server when saving.
3. **Saving**: `PUT /nights/{id}/loot` checks the version, adds raid and reserved, saves, writes the activity entry and then the Loot tab.

## Project Structure

```text
shared/src/loot/gargul.ts              # reads both exports
shared/src/loot/loot.ts                # picks, matches and merges awards
shared/src/game-data/items.ts          # item numbers and names for each raid
api/src/nights/loot.ts                   # saves and lists loot
api/src/nights/people.ts                # shared with 004
api/src/google-sheet.ts                # Loot tab
web/src/parts/Loot.tsx                 # paste, check and correct on a night
web/src/pages/Loot.tsx                 # look up people and items
```

## Risks

| Risk | Plan |
| --- | --- |
| The softres.it result looks different in the guild's version | `/gl export` was checked on a real export and covers everything needed. The other one is an extra. |
| Gargul changes its export | The page says it can't read it, awards can be added by hand, and tests hold one example of each format. |
| Officers forget to paste | A reminder on finished nights. The export can be pasted later, as long as Gargul still has it. |
| A year of records gets slow to read | Records hold numbers and short names only. If a test with 150 nights takes over 2 seconds, keep one summary per year. |

## Other features

- **004 In-game addon**: shares Characters. Shep wants it to handle loot as Gargul does, so awards may come from either. Both are pasted in the same box, which tells the formats apart, and everything after reading is the same. The addon's format is set in 004 and gets its own reader beside `gargul.ts`, built once the addon can export.
- **005 Boss assignments**: not affected.

## Complexity Tracking

No violations.
