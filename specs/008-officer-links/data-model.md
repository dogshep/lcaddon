# Data Model: Officer Links and Activity Log

This adds to the [first feature's data model](../001-raid-night-planner/data-model.md).

| Record | Key fields | Notes |
| --- | --- | --- |
| Officers | list of id, name, key hash, made on, last used on | One record, so two officers cannot overwrite each other's change unnoticed |
| Activity entry | id, time, officer id or `shared` or `schedule`, name at the time, sentence, night id and title | One record each. The id starts with a countdown of the time, so the newest sort first |
| Guild settings | adds shared link off, and the hash of the Azure key that was turned off with it | |

## Who a key belongs to

1. A key that matches an officer's hash is that officer.
2. Otherwise, while the shared link is on, it is checked as today and counts as `shared`.
3. Once the shared link is off, `OFFICER_KEY` from Azure counts as `shared` only if it differs from the one that was turned off. Saving a new value there is the way back in.
4. Anything else is not an officer.

## Rules

- Names are 1 to 40 characters and unique, ignoring capitals.
- "Last used" is written at most once a day for each officer.
- An entry is saved after its change succeeds. If saving it fails twice, the error goes to the Azure log and the officer's change stands.
- Old entries are deleted when an officer opens Activity.
