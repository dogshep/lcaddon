# Implementation Plan: Record Loot Only

**Branch**: `021-loot-only` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

A loot-only record is a saved night with one raid and a mark that says so. Pasting, checking, saving, the **Loot** page and the Google Sheet's **Loot** tab work with it as they are. Everything that is about raid nights skips it.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: `Night` gets `lootOnly?: true`. Saved nights stay as they are.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One button on **Loot** and one short page. Nothing is added to the raid page. |
| II. Keep the Tools People Know | Pass. The loot master uses `/gl export` as today. |
| III. No Accounts for Raiders | Pass. Raiders do nothing. |
| IV. Officers Decide | Pass. Nothing is saved until an officer has checked it. |
| V. Raid Night Must Not Break | Pass. Items can be added by hand without an export. |
| VI. Public Code, Private Guild Data | Pass. Only officers get the list of known people. Tests use made-up people. |
| VII. Game Content Is Data | Pass. The raids to choose from are the list of raids. |

## How it works

1. **Making one**: `POST loot` takes a raid and a date, for officers. It returns the record for that raid and date if there is one. Otherwise it saves a night with that raid, already finished, starting at 8 PM Eastern on that date. It reads no other site and writes no tab for the night.
2. **The form**: `web/src/pages/Loot.tsx` gets the button and the form. It uses the list of nights to find a planned one for that raid and date.
3. **The short page**: `web/src/pages/Night.tsx` hands a loot-only night to a new `web/src/parts/LootOnly.tsx`, which shows the existing `Loot` part with the paste box open, and **Delete**.
4. **Which day**: in `shared/src/loot/loot.ts`, a loot-only night takes everything from its date, because nobody said when the raid started.
5. **Who won**: `GET people` also returns in-game names. The short page gives those people to the check and to the winner lists, after what nearby nights know.
6. **Left out**: Raid nights and the planning form, Consumes, Attendance, regulars, the nights the weekly schedule looks at, and the night's own Google tab. The list of nights keeps the record, marked, because the loot check needs it to tell two raids on one day apart.
7. **Refused**: changing raids, unlocking, finishing and signups on a loot-only night.

## Risks

| Risk | Plan |
| --- | --- |
| A part of the site still treats it as a raid night | One test makes a loot-only record and checks every place in FR-001. |
| An officer records a planned night's loot apart | The form links to the planned night first. |
| Two people share a name | The check already asks when a name fits two people. |

## Complexity Tracking

No violations.
