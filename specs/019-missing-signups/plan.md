# Implementation Plan: Missing signups

**Branch**: `019-missing-signups` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

Finished nights already say who raided, so regulars and the full list are worked out from what is saved. The only new record is who was taken off the list. Tags are read from the two sites at the moment they are needed.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: one small guild record, `unlisted`, by person with the date.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One closed line in an existing list, and a tab on an existing page. No setting. |
| II. Keep the Tools People Know | Pass. People still sign up and reserve where they do now. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. An officer reads the list and posts the message. |
| V. Raid Night Must Not Break | Pass. If a site is down, the list still shows and the message has plain names. |
| VI. Public Code, Private Guild Data | Pass. IDs are never saved, and only officers get the list. Tests use made-up people. |
| VII. Game Content Is Data | Pass. Raid sizes come from the game data. |

## How it works

1. **Regulars**: `shared/src/regulars.ts` takes the finished nights, this night and the `unlisted` dates, and returns who is missing with their weeks. It uses the results from `attendance.ts`, so joined names and alts follow the same rules, and `weekOf` for weeks. Nights before someone's `unlisted` date don't count for them.
2. **The night's data**: `view.officer` gains `missing`: the people not signed up, and those taken off who would otherwise be listed. It is worked out only while the night isn't finished. **No reserves yet** needs nothing new, because the page already works that out for its count.
3. **Tags**: `GET nights/{id}/tags`, for officers, takes the people to tag. It goes through this night and then the others, newest first, and only reads an event or sheet that someone still wanted is known to be on. It stops when everyone is found or after 12 reads. Each ID is turned into its code and compared, so only the asked-for people are returned. Reads go through the existing `Fetcher`. An event that is gone is skipped, and a site that is down is not asked again.
4. **The message**: `shared/src/nudge.ts` builds the text. Discord turns `<@ID>` into a tag. The browser copies it with a promise, because some browsers refuse to copy after waiting for an answer. If copying is refused, the text is shown to copy by hand, as **Copy for addon** does.
5. **Everyone**: the page already receives every finished night and player, so the tab needs no new call. Today's table moves to `web/src/parts/AttendanceNights.tsx` unchanged.
6. **Stop listing**: `PUT nights/{id}/unlisted`, for officers, with a log entry. It saves that night's start, so only raids from then on count.

## Privacy

The planner's rule is that a Discord ID is never saved. Saving them would make tags simpler, but would keep a list of the guild's Discord users in the planner. Reading them on demand keeps the rule. Raid-Helper already shows them to anyone with the event's link, and softres.it includes them in its export. What changes is that an officer's browser receives IDs after pressing the button, for the people that officer asked about.

## Project Structure

```text
shared/src/regulars.ts                 # who is a regular, and who is missing
shared/src/nudge.ts                    # the two messages
api/src/nights/missing.ts              # the list, tags and Stop listing
api/src/nights/view.ts                 # officer.missing
api/src/router.ts                      # the two calls
web/src/parts/Missing.tsx              # the line in Signups
web/src/parts/AttendanceNights.tsx     # today's table, moved
web/src/parts/AttendanceEveryone.tsx   # the full list
web/src/parts/AttendanceParts.tsx      # what both tables share
web/src/pages/Attendance.tsx           # the two tabs
```

## Risks

| Risk | Plan |
| --- | --- |
| Old Raid-Helper events can't be read after a while | Not tested yet (T001). A regular was on an event in the last weeks, so only recent ones matter, and softres.it is a second source. Until then the message falls back to plain names. If recent ones are gone, saving IDs would need Shep's decision. |
| Pasted tags don't notify in some Discord app | T001 has Shep paste one on a computer and a phone. |
| The list annoys people who are away | **Stop listing**, and anyone who declined is never listed. |
| The raid page reads more records | Officers only. Attendance reads the same ones, about 150 nights a year. |

## Complexity Tracking

No violations.
