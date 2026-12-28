# Implementation Plan: A Raid Page That Stays Still

**Branch**: `016-still-raid-page` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

The raid page becomes as tall as the screen, with two sides that scroll on their own. The parts inside it stay mostly the same and move to a fixed place. The API, the stored data and the raid rules don't change.

## Technical Context

**Language and tools**: TypeScript, React and CSS, tested with Vitest and Playwright. Nothing is added.

**Storage**: one name in the browser's own storage. Nothing on the server.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Needs the amendment below. No new page or setting. |
| II. Keep the Tools People Know | Pass. The links to Raid-Helper and softres.it stay at the top. |
| III. No Accounts for Raiders | Pass. A remembered name is optional and not an account. |
| IV. Officers Decide | Pass. Warnings always show or are counted. |
| V. Raid Night Must Not Break | Pass. The age of the data stays under the title. |
| VI. Public Code, Private Guild Data | Pass. The name never leaves the device. |
| VII. Game Content Is Data | Pass. |

### Amendment to principle I

Today it says "Rosters and warnings are always in view, and any other list is one press away." This plan's pull request changes it to:

> Warnings are always in view. Rosters are always in view on a computer and one press away on a phone, and so is any other list. The page's controls keep their place.

The version becomes 2.2.0.

## How it works

1. **The frame**: `Night.tsx` draws four rows: title, line, tabs and the two sides. It is `100dvh` high, so a phone's address bar doesn't hide the end. From 1000 pixels wide there are two sides, and below that tabs. On a screen lower than 520 pixels the frame lets go and the page scrolls.
2. **The line**: `web/src/parts/StatusLine.tsx`. One function, `nightLine(...)`, picks what to say, tested for every row of the table in the spec. It takes over the save bar, the start of `PickedBar` and the top of `NightNotices`.
3. **The right side**: it holds the lists of `NightLists` and one opened tool, person or notice list over them. Lists stay in the page while hidden, as today.
4. **Moved, not rewritten**: `Tools`, `PostRosters`, `CopyRosters`, `LastRosters`, `SplitChanges`, `BackupList` and the rest of `PickedBar` keep their code and open on the right.
5. **Raider and search**: `YourRaid.tsx` and one shared search, as planned in 014.
6. **What goes away**: sticky buttons, measuring the save bar, and jumping to a list.

014 keeps what is built. Its tasks T013 to T015 move here.

## Risks

| Risk | Plan |
| --- | --- |
| A raid is on Tuesday, December 29 | Shep, 2026-12-28: don't hold big changes back, but be wary of ones that affect raiders. Each pull request says what raiders will notice, and Shep picks when to merge. |
| A frame as tall as the screen can cut things off on phones | Tests at 360 by 640, sideways and with large text. The page scrolls normally when there is little room. |
| Dragging someone to a raid that is out of sight | The left side scrolls while dragging near its edge, and tapping works as before. A test covers four raids. |
| Phones and laptops officers use are different from the tests | Shep tries part 1 on their own devices before part 2 starts. |

## Complexity Tracking

No violations once the amendment is accepted.
