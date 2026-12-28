# Implementation Plan: Shorter Raid Page

**Branch**: `014-raid-page-layout` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

This moves and tightens what the raid page already shows. The API, the stored data and the raid rules stay the same. It is built in three parts that can each be released alone, all after the raid test on Tuesday, December 29.

## Technical Context

**Language and tools**: TypeScript and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: one name in the browser's own storage. Nothing on the server.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Needs the amendment below. No new page or setting, and fewer things on screen. |
| II. Keep the Tools People Know | Pass. The links to Raid-Helper and softres.it stay at the top. |
| III. No Accounts for Raiders | Pass. A remembered name is not an account and is optional. |
| IV. Officers Decide | Pass. Warnings and suggestions stay in view. |
| V. Raid Night Must Not Break | Pass. Pasting an export moves under **More**. The age of the data stays at the top. |
| VI. Public Code, Private Guild Data | Pass. The name never leaves the device. |
| VII. Game Content Is Data | Pass. |

### Amendment to principle I

Today it says "Everything about a raid night MUST be visible on one page." With a switching box, some of it is one press away. This plan's pull request changes it to:

> Everything about a raid night MUST be on one page. Rosters and warnings are always in view, and any other list is one press away. A new feature goes into an existing list, the **More** menu or its own page, never into a new section of the raid page without Shep's yes.

The rest of the principle stays. The version becomes 2.1.0.

## How it works

1. **The box**: `web/src/parts/NightLists.tsx` draws the buttons as tabs and holds the four lists. Every list stays in the page and the ones not chosen are hidden, so unsaved boss jobs and half-filled loot forms survive a switch. Warnings about unsaved jobs show on the Boss jobs button.
2. **Staying on screen**: the row of buttons sits under the title and sticks to the top of the screen. The "unsaved changes" bar sticks below it, so the buttons never move for it. At first they stuck to the bottom until the box was reached. Shep asked for them to stay at the top on December 28.
3. **Boss jobs** move out of `RaidCard` into the box, with one part for each raid. `JobsCard` only gains a way to say that it has unsaved changes.
4. **The top**: `NightHeader` gets the yellow button from one function, `nextStep(view, ...)`, tested for every row of the table in the spec. **More** is a new part, `web/src/parts/MoreMenu.tsx`.
5. **Officer tools**: the forms in `Tools.tsx` stay the same, but open one at a time above the rosters, where posting and copying already open.
6. **Tighter rosters**: `Needs` in `RaidCard.tsx` becomes one sentence. Rows are lower with a mouse and stay 44 pixels on a touch screen (`pointer: coarse`). The class is dropped from each row, because the name's color shows it, and stays for screen readers. "Wanted by more than one person" goes, and the Reserves table marks the items from the **Loot to spread first** setting, such as tier pieces.
7. **One raid on a phone**: buttons choose the raid, and its groups are two to a row so a raid fits on about one screen. A selected person stays selected when the raid changes.
8. **Raider summary**: `web/src/parts/YourRaid.tsx` replaces "Find your raid" for raiders, with the name in `localStorage`. It reads the rosters and reserves the page already has.
9. **Search**: one text, kept in `Night.tsx`, filters Reserves and Signups with one shared rule and marks the person in the rosters.

`Night.tsx` is 590 lines today. The box, the menu and the summary keep their own code out of it.

## Risks

| Risk | Plan |
| --- | --- |
| Officers know the page as it is, and a raid is on Tuesday | Shep decided on December 28 to release part 1 before it. Each part is its own pull request, so Shep sees it in steps. |
| Something becomes harder to find under **More** | A browser test checks that every tool of today is still there. The guides say where each went. |
| Ctrl+F doesn't find text in a hidden list | The search looks through Reserves and Signups together. |
| Other features change the page at the same time | They keep working, because the parts themselves stay the same. Whichever is merged second moves its piece. |

## Complexity Tracking

No violations once the amendment is accepted.
