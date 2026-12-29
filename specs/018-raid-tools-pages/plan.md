# Implementation Plan: Tidier Raid Tools and Settings

**Branch**: `018-raid-tools-pages` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

The forms and lists stay as they are and move to better places. Only the page changes. The API, the stored data and the raid rules don't.

## Technical Context

**Language and tools**: TypeScript, React and CSS, tested with Vitest and Playwright. Nothing is added.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. No new page or setting, and controls keep their place. |
| II. Keep the Tools People Know | Pass. Nothing changes. |
| III. No Accounts for Raiders | Pass. Raiders see no change. |
| IV. Officers Decide | Pass. Nothing changes. |
| V. Raid Night Must Not Break | Pass. The raid night page is not touched. |
| VI. Public Code, Private Guild Data | Pass. |
| VII. Game Content Is Data | Pass. The raids in Settings still come from the list of raids. |

## How it works

1. **The menu**: `web/src/parts/ToolsHeader.tsx` draws the menu and the title for every officer page. It replaces the links on Raid tools and **All raid nights** on the others.
2. **Raid nights**: `RaidTools.tsx` shows the list beside `NewNight`. One tested function, `web/src/nights.ts`, sorts nights into coming up, not finished yet and finished. The page's title becomes **Raid nights**, and its address stays `/raids`.
3. **Settings**: `Settings.tsx` shows one tab at a time. Hidden tabs stay in the page, so nothing typed is lost. A save updates only its own part of what is on screen.
4. **Tabs**: they look and work like the ones on the raid night page.

## Risks

| Risk | Plan |
| --- | --- |
| Officers look for things where they were | Names stay the same, except the page's title. The officer guide is updated in the same pull request. |
| A raid is on Tuesday, December 29 | The raid night page is not touched. Shep picks when to merge. |

## Complexity Tracking

No violations.
