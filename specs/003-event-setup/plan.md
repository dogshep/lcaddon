# Implementation Plan: Event Setup and Weekly Schedule

**Branch**: `003-event-setup` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

One documented Raid-Helper call creates both the signup and its softres.it sheet ([research](./research.md)). The tool wraps it in a Create button first, then runs the same code from an hourly check for weekly raids.

## Technical Context

**Language/Version**: TypeScript on Node.js 22, as today

**Primary Dependencies**: none added

**Storage**: Azure Table Storage, with two new kinds of record

**Testing**: Vitest with a fake Raid-Helper, and Playwright for the forms. No test calls the real sites.

**Target Platform**: Azure Static Web Apps, plus one scheduled GitHub Actions workflow

**Project Type**: Web application

**Performance Goals**: a night is created in under 30 seconds

**Constraints**: no timers on Azure's free plan, public workflow logs, no added monthly cost

**Scale/Scope**: one Discord server and up to 7 weekly raids

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. The current form gains a Create choice, and the schedule is one page. |
| II. Keep the Tools People Know | Pass. Raiders still sign up in Raid-Helper and reserve on softres.it. |
| III. No Accounts for Raiders | Pass. Signing in on the sheet stays optional. |
| IV. Officers Decide | Pass. Weekly raids start paused, and officers can skip or pause any of them. |
| V. Raid Night Must Not Break | Pass. Pasting links keeps working. |
| VI. Public Code, Private Guild Data | Pass. Keys live in Azure and GitHub secrets. The workflow prints only counts. |
| VII. Game Content Is Data | Pass. Each raid type gains its softres.it name as data. |

Checked again after the design below: no change.

## How it works

1. **Prepare**: pick the night's random ID first, so its page link can go into the event text.
2. **Claim**: save the posting record for that raid and date. If it exists, stop.
3. **Post**: call Raid-Helper once, with the sheet settings unless the sheet is shared.
4. **Save**: store the night with its event ID and sheet ID, then mark the posting done.
5. **Recover**: if any step after the claim fails, follow "Never posting twice" in the research.

The button and the schedule share these steps. A night made by the button gets a one-off posting record with its own ID, so a double press is also caught.

**The hourly check** calls `POST /schedule/run` with its own key. Each call posts at most one raid and says whether more are due, so no call runs long. Raids are handled in start order, so Tuesday's sheet exists before Thursday needs it.

**Keys** are two new Azure settings:

- `RAID_HELPER_KEY`: from `/apikey` in Discord.
- `SCHEDULE_KEY`: a random password, also saved as a GitHub secret. It can only run the check.

**Discord setup** is filled in by pasting an existing Raid-Helper event link and a channel link. The tool reads the server, signup template and leader from the event.

## Project Structure

```text
shared/src/schedule.ts             # due dates, clock changes, sheet sharing
shared/src/game-data/raids.ts      # adds each raid's softres.it name
api/src/setup/raid-helper-api.ts   # the Raid-Helper call
api/src/setup/post-night.ts        # claim, post, save, recover
api/src/setup/schedule.ts          # weekly raids and the hourly check
web/src/pages/NewNight.tsx         # Create, or paste links
web/src/pages/Schedule.tsx         # weekly raids, upcoming and failed
.github/workflows/schedule.yml     # calls the check every hour
```

**Structure Decision**: new files hold nearly everything, because Thursday groups, alts and the export (001, T033 onward) are being built in `api/src/nights.ts` now. This feature starts from `main` after that work merges.

## Risks

| Risk | Plan |
| --- | --- |
| Creating events needs Premium after all | T002 finds out first. Shep has said buying it is fine, and is asked before any purchase. |
| Nobody receives the sheet's raid-leader token | Officers can read everything without it. If they need to edit sheets, choose between a sheet made by hand and the undocumented form. |
| A test or bug posts to the real channel | Tests use a fake Raid-Helper. Live checks use a private channel. New weekly raids start paused. |
| The hourly check stops | The officers' page warns, and opening it catches up. |

## Complexity Tracking

No violations.
