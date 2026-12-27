# Data Model: Boss Assignments

This adds to the [first feature's data model](../001-raid-night-planner/data-model.md).

## Data in the code

`shared/src/game-data/abilities.ts`

| Field | Example | Notes |
| --- | --- | --- |
| id | `interrupt` | Never changes |
| name | Interrupt | What officers see |
| classes, specs | Rogue, Shaman | Same shape as the buff list |
| roles | `tank` | For needs that come from the signup's role |

## Job

| Field | Required | Notes |
| --- | --- | --- |
| id | Yes | Random, stays the same when the job is renamed |
| boss | No | Empty means the whole raid, all night |
| name | Yes | Up to 60 characters, such as "Interrupt Shriek" |
| need | No | An ability id. Empty means anyone |
| prefer | No | One class or role to try first |
| count | Yes | 1 to 8 people |
| inOrder | No | People take turns: first, second, third |
| mark | No | One of the eight raid marks |
| tip | No | Up to 120 characters |
| tonight | No | Added on one night only, so a newer list doesn't remove it |

Jobs are kept in the order they are shown. Bosses appear in the order of their first job.

## Saved records

| Record | Key | Fields |
| --- | --- | --- |
| `jobs` | raid type | on, jobs. Missing means off and empty |
| `assignments` | night | for each raid of the night: a save number, its own copy of the jobs, and the people for each job |
| `roster-post` | night | gains the message that holds the jobs, and a hash of its text (User Story 6) |

People are the same one-way signup codes that rosters use. `people[jobId]` is a list as long as `count`, with `null` for an open place, so the second interrupter stays second when the first is missing.

A 40-person night with 60 jobs is about 15 KB, which the storage already splits when needed.

## Worked out when shown, never saved

| State | When |
| --- | --- |
| Open | Nobody has the place |
| Lost | The saved person is no longer in that raid. Shown as open, with their name |
| Cancelled | The person is on the roster but no longer signed up |
| Unusual | The person can't do the job as far as the tool knows |
| Doubled | The person has another job on the same boss |

## How filling works

For each raid and each boss, in order:

1. Take the open and lost places. Leave the rest alone.
2. For each place, list the people who can do it: on that raid's saved roster, not cancelled, class known, with the need.
3. Leave out people who already have a job on this boss.
4. Find the largest set of places that can be filled with one person each. Among equal answers, prefer in this order: who had the job in the same raid's last night, the job's `prefer`, people who aren't busy tanking (or healing, when the job is an interrupt), fewest jobs that night, roster order.
5. Give what is still open to someone who already has a job on this boss, fewest first. Never to someone with a tank job there, and never twice in the same job.
6. Whatever is left stays open, with the classes that could do it.

A job for the whole raid doesn't count as a job on each boss.

## Rules

- A person can only be saved on a job if they are in that raid's saved roster.
- A finished night's jobs can't change.
- Deleting a night deletes its assignments.
- Turning a raid's jobs off hides them and deletes nothing.
