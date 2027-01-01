# Implementation Plan: Excused absences

**Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

Each night gets one new record with its excuses. The attendance rules read it, and only officer calls send it.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: a new kind of record, `excuses`, one per night: `{ [signupId]: { reason?: string } }`. Saved nights stay as they are.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One button or tick box, and one optional box. |
| III. No Accounts for Raiders | Pass. Raiders do nothing. |
| IV. Officers Decide | Pass. Only an officer excuses, and can take it back. |
| V. Raid Night Must Not Break | Pass. No other site is read. |
| VI. Public Code, Private Guild Data | Pass. Reasons only leave the server for officers. Tests use made-up people. |

## How it works

1. **The rule**: `shared/src/attendance.ts` gets a fourth result, `excused`, for a 20-player night where the person didn't raid and any of their characters is excused. `attendancePercent` leaves those nights out.
2. **Saving**: `api/src/nights/excuses.ts` with `PUT nights/{id}/excuses`, `officer` in the router. It checks the input with `check`, saves with `update` and calls `s.did(...)` without the reason.
3. **Sending**: the officer-only attendance call includes excuses, and `view.ts` adds them inside `officer`. The public and reviewer views never read the record.
4. **The page**: the buttons in the Attendance name list, and the tick box in **Details** on the raid page. Nothing on the raid page moves.
5. **Deleting a night**: `lifecycle.ts` also removes its excuses. `writeTab` is not called.
6. **Help**: `docs/officer-guide.md` says how to use it.

## Risks

| Risk | Plan |
| --- | --- |
| A reason reaches someone who isn't an officer | One test compares everything a raider and a reviewer can get, with and without excuses. It must be the same. Another checks the activity log. |
