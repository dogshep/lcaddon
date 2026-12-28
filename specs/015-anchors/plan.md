# Implementation Plan: Anchors

**Branch**: `015-anchors` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

One new guild record remembers who the anchors are. The splitter gets one more goal, between an even mix of roles and spreading loot. The list sits under **Officer tools**, next to **Keep people together or apart**.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: one new record in Azure Table Storage, with no added monthly cost.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. No new page or section, and nothing for raiders to do. |
| II. Keep the Tools People Know | Pass. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Officers choose the anchors and can move anyone. |
| V. Raid Night Must Not Break | Pass. It uses only what is already saved. |
| VI. Public Code, Private Guild Data | Pass. The list is in storage and only sent to officers. |
| VII. Game Content Is Data | Pass. Nothing here depends on a raid. |

## How it works

1. **Record**: `anchors` / `guild` holds the marked people by id: `{ "<person>": true }`. A person has the same id every night, as with backups.
2. **Saving**: `PUT /anchors` takes `{ person, anchor }`, officers only. It saves with `update`, so two officers can't overwrite each other. The log entry is "changed the anchors".
3. **Sending**: the officer part of the night's view gains `anchors`, for people on this night. The rest of the view doesn't change.
4. **Splitting**: `POST /nights/{id}/split` is already officers only. It reads the record itself and passes the ids in `SplitRules`. Its reply is still only rosters.
5. **Scoring**: `makeScorer` adds one number after `uneven`: how far the raids are apart in anchors beyond one, for the total, tanks, healers and damage, added up. Alts are left out. `pickPlayers` and `arrange` are not touched.

## Where a mark could leak

| Place | Why it doesn't |
| --- | --- |
| What a raider's browser loads | The list is only in the officer part of the view, as with backups. A test compares a raider's whole reply with and without a mark. |
| Google Sheet, Discord post and picture | They are built from the view raiders get. |
| Addon text | It is written from named fields, and a test checks it. |
| Activity log | Officers only. It names nobody, so a removed mark leaves no record. |
| A shared screen | The list is closed on opening. No tag, count or reason appears on the raids, the bar for a selected person or **What this split changed**. |
| The public code | It shows that anchors exist, not who they are. |
| Working backward from the rosters | Someone could run the public code on the public signups and compare. Pins, pairs and moves by hand are private and change the result too, so this gives a guess at best. |

## Trial

A throwaway version ran on 100 made-up nights: 28 signups, two 20-player raids, two random reserves each from 25 items, and eight anchors (two tanks, two healers, four damage).

| | Today | Anchors after loot | Anchors before loot |
| --- | --- | --- | --- |
| Nights split 5 to 3 or worse | 65 | 33 | 0 |
| Nights split 6 to 2 or worse | 23 | 4 | 0 |
| Pairs of people in one raid who want the same item, on average | 19.7 | 19.7 | 20.3 |

Before loot works every time and costs about half a clash a night, so the plan puts it there. Real reserves pile up on fewer items, so real numbers will differ.

## Project Structure

```text
shared/src/types.ts             # anchors in SplitRules
shared/src/split/score.ts       # the new goal
shared/src/view.ts              # anchors, for officers
api/src/nights/people.ts        # saves an anchor
api/src/nights/rosters.ts       # gives them to the splitter
api/src/nights/view.ts          # sends them to officers
api/src/router.ts               # PUT /anchors
web/src/parts/Tools.tsx         # the list
```

## Risks

| Risk | Plan |
| --- | --- |
| Someone tells a raider about the list | It holds only strengths, so it never says that anyone is weak. |
| Officers mark so many people that it stops helping | The officer guide suggests about four to eight for two raids. |
| The [shorter raid page](../014-raid-page-layout/plan.md) replaces **Officer tools** with **More** | Whichever is built second fits the other. In the new layout the list is one entry under **More**, in the group Change. |

## Complexity Tracking

No violations.
