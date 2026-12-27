# Implementation Plan: Boss Assignments

**Branch**: `005-boss-assignments` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

Each kind of raid gets a job list, stored as data that officers can edit. A shared function fills the jobs from the saved roster, an officer adjusts and saves, and raiders read them on the raid night's page. Everything is off until an officer turns a raid's list on.

## Technical Context

**Language/Version**: TypeScript on Node.js 22, as today

**Primary Dependencies**: none added

**Storage**: Azure Table Storage, with two new kinds of record

**Testing**: Vitest for filling and saving, Playwright for the page. Tests use made-up people.

**Target Platform**: Azure Static Web Apps, as today

**Project Type**: Web application

**Performance Goals**: filling a 40-person raid feels instant, under 0.2 seconds

**Constraints**: no added monthly cost, and no change for raids whose jobs are off

**Scale/Scope**: up to 40 people, 15 bosses and 100 jobs in a raid

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. Jobs are part of the raid's card on the same page. Job lists get one page for officers, because they are set up once for each raid and would crowd the night. |
| II. Keep the Tools People Know | Pass. Raiders enter nothing. |
| III. No Accounts for Raiders | Pass. Jobs are on the page that anyone with the link can open. |
| IV. Officers Decide | Pass. Filling never replaces a person, and open jobs say why. |
| V. Raid Night Must Not Break | Pass. Jobs are a separate record, so a problem there leaves the rosters showing. |
| VI. Public Code, Private Guild Data | Pass. The code holds no jobs, only which class can do what. |
| VII. Game Content Is Data | Pass. Abilities and jobs are data, and officers can change jobs without code. |

Checked again after the design: no change.

## How it works

1. An officer turns on a raid's list under **Job lists**.
2. On a night with saved rosters, each raid's card shows a **Jobs** section with **Fill jobs**. The first fill copies the current list into the night.
3. Filling runs in the browser with the code in `shared/`. The result is a draft until **Save jobs**.
4. The server checks the version, the limits and that everyone is in that raid, then saves.
5. The page compares saved jobs with the current roster each time it is shown, so lost and cancelled people stand out without anything being rewritten.
6. If the list changed after the night copied it, officers see **Use the new list**. It keeps people on jobs that still exist.

## Project Structure

```text
shared/src/game-data/abilities.ts   # who can do what
shared/src/jobs/jobs.ts             # what a job is
shared/src/jobs/fill.ts             # picks people
shared/src/jobs/match.ts            # finds the best set of people for a boss
shared/src/jobs/state.ts            # open, lost, doubled and unusual, plus rows for copying and the addon
api/src/job-lists.ts                # the usual jobs of each raid
api/src/nights/jobs.ts              # a night's jobs
web/src/parts/JobsCard.tsx          # the Jobs section on a raid's card
web/src/parts/JobForm.tsx           # adding or changing a job
web/src/pages/JobLists.tsx          # the officers' page for the lists
```

**Structure Decision**: new files hold nearly everything. This feature adds a few lines to its `api/src/nights/view.ts` (showing jobs), `api/src/nights/lifecycle.ts` (deleting a night) and `web/src/pages/Night.tsx`.

## Risks

| Risk | Plan |
| --- | --- |
| Nothing uses the feature until a raid needs it, so a fault stays hidden | Tests and a test night cover it with made-up jobs, and the first release is checked with [quickstart](./quickstart.md). |
| A class can't do what the list says | Officers can pick anyone. Correcting the ability list is a one-line change. |
| It grows as complicated as oxm.gg | Maps, positions, conditions and timers are out of scope. A job has three required fields. |
| Tier or talent changes make someone a poor pick | The tool only knows the spec. Officers swap people, and the swap is kept on Thursday. |
| Discord takes the rosters but not the jobs | The page says so, and posting again adds the jobs without a second roster post. |

## Complexity Tracking

No violations.
