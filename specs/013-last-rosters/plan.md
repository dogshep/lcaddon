# Implementation Plan: Last Rosters

**Branch**: `013-last-rosters` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

The server already saves every night's rosters and draws them. One new officer call returns the pictures of the two earlier nights and who was on them. One new part of the raid page shows them.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: nothing new is stored.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One button on the raid page, no new page or setting. |
| II. Keep the Tools People Know | Pass. It uses the picture people know from Discord. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. It only shows. |
| V. Raid Night Must Not Break | Pass. The pictures load only when the button is pressed, and a failed one leaves the rest working. |
| VI. Public Code, Private Guild Data | Pass. Tests use made-up people. |
| VII. Game Content Is Data | Pass. The raid size comes from each raid. |

## How it works

1. **Which nights**: `api/src/nights/earlier.ts` takes nights that start before this one and share a raid size, newest first, and keeps the first two with someone on their saved rosters. The officer part of the night's view says whether there are any, so the button only shows when it has something to open.
2. **The call**: `GET nights/{id}/earlier`, for officers, returns for each night its id, title, start time, picture, the rosters in words, and the people on them. If a picture fails, it is `null` and the rest is still sent. It changes nothing, so it is not in the activity log.
3. **The picture**: `rosterPost` in `shared/src/roster-post.ts` makes the same content as for Discord. `pastRosters` beside it leaves out the X and the "Open for pugs" line. `drawRosters` draws it unchanged.
4. **The names**: `comparePeople` in `shared/src/earlier.ts` compares those people with tonight's signups. People have the same id every night, because it comes from their Discord user, or from their name when added by hand. The browser does this, so the names follow new signups.
5. **The page**: `web/src/parts/LastRosters.tsx` sits above the raid cards. The button is in `web/src/parts/NightHeader.tsx`.

## Project Structure

```text
api/src/nights/earlier.ts        # which nights
api/src/setup/post-rosters.ts    # the reply, beside the Discord preview
api/src/router.ts                # GET nights/{id}/earlier
api/src/nights/view.ts           # whether there are earlier rosters
shared/src/earlier.ts            # who is missing and who is new
shared/src/roster-post.ts        # the picture without X and pug needs
web/src/parts/LastRosters.tsx    # the pictures and the two lines
web/src/parts/NightHeader.tsx    # the button
web/src/pages/Night.tsx          # shows them above the raids
```

## Risks

| Risk | Plan |
| --- | --- |
| Drawing two pictures takes a moment | They are only drawn after the button is pressed, and the page says it is loading. |
| Test nights with saved rosters show up as earlier nights | Deleting them removes them here too. |

## Complexity Tracking

No violations.
