# Implementation Plan: More People in 10-Player Raids

**Branch**: `claude/project-thread-llu6i7` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

Before a night is split, a new step decides which night each person is best kept for. The split then runs as it does today, without the people kept for another night.

## Technical Context

TypeScript, tested with Vitest and Playwright. Nothing is added or stored: everything comes from the signups and rosters already saved for each night.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. The same button. One tag on existing rows and one possible line in the existing notices. |
| II. Keep the Tools People Know | Pass. Raid-Helper signups already say who can come when. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Pins and saved rosters win, and no other night is changed. |
| V. Raid Night Must Not Break | Pass. Without fresh signups the last ones are used. |
| VI. Public Code, Private Guild Data | Pass. Tests use made-up people. |
| VII. Game Content Is Data | Pass. Raid sizes and role numbers come from each raid. |

## How it works

1. **The week**: `api/src/nights/rosters.ts` loads the unfinished nights with the same kind of raid in the same raid week, leaving out nights that `continuesRaid` says are the same run. It refreshes their signups first, at most once a minute, as opening their pages does.
2. **Who has a spot already**: people in another night's saved rosters count as saved there. `saveState` already knows how to leave them out, and it tells a player's characters apart by class.
3. **Who goes where**: `shared/src/split/share-week.ts` gives each person at most one spot across the nights. It fills the tank and healer minimums first, then the other spots, taking people in the order of FR-002. When a night is full, it checks whether someone there can move to another night they signed up for, and so on along the chain. This is standard bipartite matching with augmenting paths. It finds the largest possible number of people, and is instant for 40 people and four nights.
4. **Even nights**: people who can go on either night then move from the fuller night to the emptier one, as long as roles stay covered. Only as many nights are opened as the signups call for, as `splitNight` does for raids today.
5. **Second runs**: spots still open go to people's other characters.
6. **The split**: `splitNight` gets this night's people without those kept for another night. Balance, buffs, anchors and loot work as before. With no other night, step 3 is skipped and nothing changes.
7. **The page**: `view.officer` gains, for each person here, the other nights they signed up for or are placed in. `Night.tsx` shows the tag, and `nightNotices` the warning.

## Risks

| Risk | Plan |
| --- | --- |
| Someone signs up for one night only because they didn't see the other | Officers see who is left out and can still drag anyone in. |
| Sunday's split keeps someone for Monday, and Monday is cancelled | Delete Monday or have them sign off there, then **Split again** on Sunday. |
| Officers split Monday first | It works in any order, because each split looks at the same week. |
| Tuesday and Thursday splits change by accident | A test compares them before and after. |

## Complexity Tracking

No violations.
