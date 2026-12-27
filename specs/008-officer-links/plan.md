# Implementation Plan: Officer Links and Activity Log

**Branch**: `008-officer-links` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

The officer check, which answers yes or no today, will answer who. Each change then saves one entry under that name.

## Technical Context

**Language/Version**: TypeScript on Node.js 22, as today

**Primary Dependencies**: none added

**Storage**: Azure Table Storage, with two new kinds of record ([data model](./data-model.md))

**Testing**: Vitest for access and entries, Playwright for the pages

**Target Platform**: Azure Static Web Apps, as today

**Project Type**: Web application

**Performance Goals**: a change takes at most one extra write, and Activity opens in under 2 seconds

**Constraints**: nobody loses access at release, and no added monthly cost

**Scale/Scope**: up to 20 officers and a few thousand entries a year

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One new page, Activity. Links are handled in Settings, where the shared link is now. |
| II. Keep the Tools People Know | Pass. Nothing changes for raiders. |
| III. No Accounts for Raiders | Pass. Officers still use a private link, with no password. |
| IV. Officers Decide | Pass. Officers choose when the shared link goes. |
| V. Raid Night Must Not Break | Pass. A failed entry never blocks a change. |
| VI. Public Code, Private Guild Data | Pass. Only hashes are stored, and the log is for officers. |
| VII. Game Content Is Data | Not affected. |

## How it works

1. **Who is asking**: `whoIs` in `api/src/auth/officer.ts` replaces `isOfficer` and returns the officer, `shared` or nobody.
2. **Recording**: the router already sees every change, so it saves the entry after the change succeeds. Each change returns its own sentence, because only it knows what was different before.
3. **Getting a link**: the front page asks shared-link users for a name, calls `POST /officers` and saves the returned key in the browser.
4. **Copying a link**: the browser already holds the key, so Settings can show your own link again. Nobody has to keep it anywhere.

## Project Structure

```text
api/src/auth/officer.ts       # whoIs, and the way back in
api/src/auth/officers.ts      # add, replace, remove, turn off the shared link
api/src/activity.ts           # save, list and delete old entries
api/src/router.ts             # passes on who is asking and saves entries
api/src/storage/              # reads a page of records, newest first
web/src/pages/Activity.tsx    # the log
web/src/parts/Officers.tsx    # officer list in Settings
web/src/parts/YourName.tsx    # the question on the front page
```

## Risks

| Risk | Plan |
| --- | --- |
| A mistake locks officers out | The shared link stays on until an officer turns it off, and a new `OFFICER_KEY` in Azure always gets Shep back in. Both have tests. |
| Someone enters another officer's name | Every added link is in the log, and the list shows all of them. |
| A removed officer still has the shared link | Removing someone while the shared link is on says so and offers to turn it off. |
| A new kind of change is added later without an entry | A test goes through every route that changes something. |

## Complexity Tracking

No violations.
