# Implementation Plan: Attendance

**Branch**: `017-attendance` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

Nearly everything is already saved: each night keeps its signups, rosters and who raided. One new officer page works out attendance from them. The form behind **Finish night** learns fill-ins and later corrections.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: no new record. The saved rosters gain an optional list of fill-ins. Attendance is worked out when the page opens, so a correction or a deleted night is right at once.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. Its own page, one item under **More**, and no setting. |
| II. Keep the Tools People Know | Pass. Raid-Helper's attendance keeps working beside it. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. An officer confirms who raided, also when the addon fills it in. |
| V. Raid Night Must Not Break | Pass. It only reads saved data, and works without the addon. |
| VI. Public Code, Private Guild Data | Pass. Attendance is only sent to officers. Tests use made-up people. |
| VII. Game Content Is Data | Pass. Raid types come from the game data. |

## How it works

1. **Counting**: `shared/src/attendance.ts` takes nights with their signups and rosters and returns players with one result per night and its reason. It has no storage or page code, so the rules are tested alone. People are joined by `playerOf`, then by exact in-game name for those added by hand.
2. **The call**: `GET attendance`, for officers, returns the finished nights, the players and the started nights that aren't finished. The page filters by weeks itself and asks again for one kind of raid, because a night can hold two kinds. `GET people`, also for officers, lists people from earlier nights for the form.
3. **Fill-ins**: `finish` in `api/src/nights/lifecycle.ts` refuses people who are not on that raid's roster today. It will also accept people signed up that night or known from earlier nights. Their signup is kept in `RostersRecord.filledIn`, so their name and class stay known, and the saved rosters don't change. They get a weekly save like everyone else who raided.
4. **Corrections**: `finish` already accepts a finished night, but it would save the reserves again and could replace that night's record with newer ones. It will keep the first ones. The log says who was added and removed.
5. **The night's data**: `night.raided` is part of what every visitor's browser receives today, although the page doesn't show it. The two calls open to anyone that return a night will leave it out. The Google Sheet reads the same view on the server, so it is removed from the replies and not from the view.
6. **The page**: `web/src/pages/Attendance.tsx`. A computer shows a table of nights. A phone shows the counts and small marks under each name.

## The addon

The addon can note who is in the raid when a boss dies and add those names to its **Copy loot** text, as a new kind of line. The planner's loot reader already skips lines it doesn't know, so old and new versions work together. This waits for two things: the results of the December 29 check, which show whether the addon can read other people's names around a boss, and the addon's loot part. The line's format is in `specs/004-in-game-addon/contracts/loot-text.md`.

The check showed that full names can be read around every boss, while messages between addons are blocked there. So each copy notes its own kills and shares nothing, and the form adds up what is pasted. Kills are used only within half a day of the raid's start, because an old night can still be open in the game. A first name alone counts only when one person on each side has it. Someone on the roster whose in-game name nobody knows keeps their tick while there are names left that nobody recognizes.

## Project Structure

```text
shared/src/attendance.ts           # the counting rules
api/src/nights/attendance.ts       # reads the nights for it
api/src/nights/lifecycle.ts        # fill-ins and corrections
api/src/nights/records.ts          # RostersRecord.filledIn
api/src/router.ts                  # GET attendance, and who raided only for officers
web/src/pages/Attendance.tsx       # the page
web/src/pages/RaidTools.tsx        # the link
web/src/parts/FinishNight.tsx      # the form, moved out of Tools.tsx
web/src/parts/NightHeader.tsx      # Correct who raided
```

## Risks

| Risk | Plan |
| --- | --- |
| Officers forget to finish a night | The page names nights that started and aren't finished. |
| One person has two rows | Exact in-game names join them. The rest stay apart, because a wrong join would be worse. |
| The page reads every night's record | The Loot page does the same. A year is about 150 nights. |
| Attendance is used to judge people | Officers only, counts without percentages, and dashes where the planner doesn't know. |

## Complexity Tracking

No violations.
