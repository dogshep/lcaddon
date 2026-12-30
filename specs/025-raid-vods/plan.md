# Implementation Plan: Raid VODs

**Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

Each night gets one new record with its VODs. Officers get it with the rest of the raid page, and change it from a form under **More**. Raiders sending their own is a second part on top, which the first part doesn't depend on.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: a new kind of record, `vods`, one per night: `{ vods: { videoId, person, name, at, by }[] }`. `person` is the signup's id, or null for a typed name. `by` is `officer` or `raider`. Saved nights stay as they are.

**No YouTube key**: the site only checks the shape of the link. It never contacts YouTube, so it can't tell whether a video exists or is private.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One item under **More**, in the place other forms open. Story 2 adds one link inside **Your raid**. |
| II. Keep the Tools People Know | Pass. Videos stay on YouTube. |
| III. No Accounts for Raiders | Pass. Raiders never need an account, and sending a VOD is optional. |
| IV. Officers Decide | Pass. Officers can remove any VOD. |
| V. Raid Night Must Not Break | Pass. No other site is read. |
| VI. Public Code, Private Guild Data | Pass. Raiders are never sent VODs. Tests use made-up links and people. |
| VII. Game Content Is Data | Pass. Nothing here depends on a raid. |

## Part 1: officers

1. **Reading a link**: `shared/src/vods.ts` turns a pasted link into a video id, or null. It takes the hosts and paths in FR-003, with or without `www.` and `m.`, and ids of 11 letters, digits, `-` and `_`. It also builds the link to show. The page and the server both use it.
2. **Saving**: a new `api/src/nights/vods.ts` with `POST nights/{id}/vods` and `DELETE nights/{id}/vods/{id}`, both `officer` in the router. The video id names the VOD to remove. Both save with `update`, so two officers don't overwrite each other, and both call `s.did(...)`. They use `getRaidNight`, which refuses loot-only records.
3. **Sending it to officers**: `view.ts` adds `vods` inside `officer`, which is null for everyone else. It reads the record only for officers.
4. **The page**: `web/src/parts/Vods.tsx` opens beside the rosters like the other forms, also on finished nights. It lists VODs by raid and name, then the form. The menu item goes in the **History** group of `NightHeader.tsx`, with the count.
5. **Deleting a night**: `lifecycle.ts` also removes its `vods`.
6. **Left alone**: `writeTab` is not called, because the Google Sheet may be shared with people who aren't officers.

## Part 2: raiders, only after Shep's yes

1. `POST nights/{id}/vods` moves from `officer` to `anyone`, and `api/tests/access.test.ts` lists it with the reason. Without an officer link it checks FR-008, and it answers only `{}`.
2. The activity log calls every change without an officer the "Weekly schedule". It gets a second name, "Raid page", for this call.
3. `YourRaid.tsx` gets **Add your VOD** once the raid has started, for the raider who chose **This is me**.

## Risks

| Risk | Plan |
| --- | --- |
| VODs slip out to raiders | One test compares everything a raider can get from a night with and without VODs. It must be the same. |
| A link that runs code or leads elsewhere | Only the video id is saved, and the link is built from it. |
| Part 2: strangers send junk | Only YouTube ids are accepted, limits per person and night, one press to remove, and officers see which ones came from the raid page. If it still happens, the call goes back to officers only. |
| Part 2: someone fills another person's limit | Officers can remove those and add more themselves. |

## Complexity Tracking

No violations.
