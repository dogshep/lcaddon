# Implementation Plan: Backup Tanks and Healers

**Branch**: `010-backup-roles` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

One new guild record remembers what each person can also play. A shared rule turns it into suggestions on each raid's card. Switching uses the correction officers can already make to a person's class and spec, so splits, Discord posts, the Google Sheet and the addon copy follow without changes.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: one new record in Azure Table Storage, with no added monthly cost.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. No new page or setting. It adds to the bar and the raid cards. |
| II. Keep the Tools People Know | Pass. Raiders sign up as before. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. The planner only suggests, and says what a switch costs. |
| V. Raid Night Must Not Break | Pass. It uses only what is already saved. |
| VI. Public Code, Private Guild Data | Pass. The record is in storage and only sent to officers. |
| VII. Game Content Is Data | Pass. The specs come from `shared/src/game-data/classes.ts`. |

## How it works

1. **Record**: `backups` / `guild` holds specs by person: `{ "<person>": [{ "className": "Warrior", "spec": "Protection" }] }`. A person has the same id every night, as with saved name matches.
2. **Saving**: `PUT /backups` takes `{ person, className, specs }` and replaces that person's specs of that class. It refuses specs that are not a tank or healer spec of the class. It saves with `update`, so two officers can't overwrite each other.
3. **Sending**: the officer part of the night's view gains `backups`, for people on this night, and `signedUpAs`, the original class and spec of anyone an officer changed.
4. **Suggesting**: `whoCouldSwitch` in `shared/src/backups.ts` takes the raids, the people, who isn't coming, the rosters on screen, the weekly saves and the backups, and returns the suggestions for each raid. It leaves out people who aren't coming before it counts tanks and healers. The raid card shows them under its numbers.
5. **Switching**: the button calls today's `PATCH /nights/{id}/signups/{person}` with the new class and spec. It is saved at once, as when an officer picks a spec by hand.
6. **Undoing**: the same call accepts `{ "original": true }`, which removes the corrected class and spec and keeps a main or alt mark.
7. **After locking**: a switch made by an officer would show under "Changed since the rosters were locked", which is meant for changes raiders make. The switch also updates the spec saved at locking, so it is not flagged.

## Project Structure

```text
shared/src/backups.ts            # which specs are offered, and who could switch
shared/src/view.ts               # backups and signedUpAs, for officers
api/src/nights/people.ts         # saves backups, undoes a switch
api/src/nights/view.ts           # sends them to officers
api/src/router.ts                # PUT /backups
web/src/parts/PickedBar.tsx      # the ticks and the undo button
web/src/parts/BackupList.tsx     # the suggestions on a raid's card
web/src/parts/RaidCard.tsx       # shows them, and what a switched person signed up as
```

## Risks

| Risk | Plan |
| --- | --- |
| Raiders see the list | It is only in the officer part of the view, and a test compares what a raider receives. |
| The numbers on the card count a tank who cancelled, but the suggestions don't | The suggestion says who isn't coming. |
| A switch changes the page raiders see while the rosters are still unsaved | This is how changing a spec works today. The officer guide says so. |

## Complexity Tracking

No violations.
