# Implementation Plan: Loot Names, Icons and Rolls

**Branch**: `022-loot-details` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

The server asks Wowhead what an item is, once, and remembers it. The page shows the icon from Wowhead's image site. The export reader learns Gargul's Detailed format, and each award gets the winning roll's type.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: a new kind of record, `items`, with the name, icon and quality of each item. `Award` gets an optional `roll`. Saved loot stays as it is.

**Checked on 2026-12-29**: `https://nether.wowhead.com/forever/tooltip/item/<number>` answers with the name, quality and icon for WoW Forever items, without a key. Icons are at `https://wow.zamimg.com/images/wow/icons/medium/<icon>.jpg`. Gargul 9.0.0 writes `itemID`, `itemLink`, `awardedTo`, `timestamp`, `OS` and `winningRollType` for each award in the Detailed format. The tooltip address isn't documented for this use, so it could change.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. No new page, section or setting. |
| II. Keep the Tools People Know | Pass. The loot master still uses `/gl export` and picks another format once. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Nothing is saved until an officer has checked it, and they can correct the roll. |
| V. Raid Night Must Not Break | Pass. Without Wowhead, loot shows as it does today. The older export still works. |
| VI. Public Code, Private Guild Data | Pass. Only item numbers go to Wowhead. Tests use made-up people. |
| VII. Game Content Is Data | Pass. New items need no change at all. |

## How it works

1. **Looking up**: a new `api/src/imports/wowhead.ts` reads one item and checks the answer. `api/src/nights/items.ts` looks up the items it doesn't have, a few at a time, and saves them. A failure is tried again after an hour.
2. **When**: when loot is shown, on **Loot** and on a raid's page. That also covers loot that is already saved.
3. **Showing**: the view carries the icon and quality beside the awards. `ItemName` shows them. The site's security header allows images from `wow.zamimg.com`, and nothing else from there.
4. **Reading**: `shared/src/loot/gargul.ts` reads the Detailed format. The item's name in its link is used if Wowhead has none.
5. **Rolls**: `roll` is Gargul's `winningRollType`. Only the loot master's own export has it. Others list every roll, so there it is the type of the winner's own roll that agrees with the off-spec mark. If that isn't clear, it stays empty. The existing off-spec mark is kept for older loot.
6. **Loot that is already saved**: the check finds it as today and offers to add the roll types that are missing.

## Risks

| Risk | Plan |
| --- | --- |
| Wowhead changes or blocks the address | Names and icons already saved stay. New items show as today. |
| Gargul changes the format | An award that can't be read is listed, as today. |
| Visitors' browsers load pictures from Wowhead | Wowhead sees a visitor's internet address, as for any picture on another site. The page they came from is not sent. |

## Complexity Tracking

No violations.
