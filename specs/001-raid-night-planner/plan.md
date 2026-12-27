# Implementation Plan: Raid Night Planner

**Branch**: `001-raid-night-planner` | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

## Summary

A small website with one page per raid night. A light API reads Raid-Helper and softres.it, stores each night, and suggests balanced rosters. Both sites were read successfully in tests with real data ([research](./research.md)).

## Technical Context

**Language/Version**: TypeScript on Node.js 22

**Primary Dependencies**: React and Vite for the page, Azure Functions for the API

**Storage**: Azure Table Storage

**Testing**: Vitest for rules, imports and API. Playwright for the main page flows.

**Target Platform**: Azure Static Web Apps, used from current phone and computer browsers

**Project Type**: Web application

**Performance Goals**: a 40-person split in under 10 seconds, a loaded page in under 3 seconds

**Constraints**: a few dollars a month, no raider accounts, no timers on the free plan

**Scale/Scope**: one guild, about 40 people a night and up to 7 raids a week

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One raid page, one officer settings page. |
| II. Keep the Tools People Know | Pass. Reads from Raid-Helper and softres.it and replaces neither. |
| III. No Accounts for Raiders | Pass. Page links are open to anyone who has them. |
| IV. Officers Decide | Pass. A split is only a suggestion until an officer saves it. |
| V. Raid Night Must Not Break | Pass. Pasted reserves, manual signups and last good data. |
| VI. Public Code, Private Guild Data | Pass. Keys live in Azure settings. Tests use made-up people. |
| VII. Game Content Is Data | Pass. Raids, classes and buffs are data files. |

Checked again after the design below: no change.

## Project Structure

### Documentation (this feature)

```text
specs/001-raid-night-planner/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
└── tasks.md
```

### Source Code (repository root)

```text
shared/     # types, game data, matching and the splitter
api/        # Azure Functions: imports, storage, access
web/        # React page
e2e/        # browser tests
```

**Structure Decision**: three small packages. `shared` holds every rule, so the page can update role, buff and loot notes at once while an officer drags people around, and the API checks the same rules on save.

## How a split works

1. Leave out Bench and Absence. Hold Tentative people back for gaps.
2. Place people tied to a raid by a weekly save or a pin.
3. Give each raid its tanks, then its healers.
4. Share everyone else out so open pug spots stay even.
5. Try swaps between raids and keep each one that improves the result, in the order set by FR-009.
6. Arrange groups of five and write the notes.

The search runs a fixed number of steps from a fixed start, so the same data always gives the same answer.

## Risks

| Risk | Plan |
| --- | --- |
| softres.it changes its export address | Pasted CSV keeps working. A test against a saved sample shows what changed. |
| Raid-Helper spec names map to the wrong class | Officers can correct a class, and T011 checks each spec. |
| Officer link leaks | Replace it from settings. |
| Buff list is wrong | An officer reviews it before the first real split. |

## Complexity Tracking

No violations.
