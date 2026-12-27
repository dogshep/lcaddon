# Data Model: In-Game Addon

## Planner

**Characters** (`characters`, key `guild`): signup id to full in-game name, entered by officers. Stored
beside `matches`, which ties a signup to a softres.it character and stays as it is.

The name used for a person is the first of these that exists:

1. the name an officer entered
2. the matched character on softres.it, if it has a first and a last name
3. the signup name, marked as not an in-game name

An alt has its own signup id, so mains and alts keep separate names.

002 loot history needs the same names to match awards. Whichever feature is built first builds this.

## Addon

Saved for the whole account in `LastCallRaidsDB`:

| Field | Meaning |
| --- | --- |
| `version` | Version of this saved data |
| `night` | The last good paste, already read |
| `raid` | Number of the chosen raid |
| `standIns` | Character in the raid to rostered name, cleared with each new night |
| `awards` | Awards by night and raid: id, time, item number and link, winner, off-spec, rolls, taken back, traded |
| `window` | Position |

Pasting a new copy of the same night keeps its awards. Awards are kept for 60 days, so a forgotten export
can still be made. The game writes all of this only on logout or reload.

An award id joins a random code, made once per login, and a counter.
