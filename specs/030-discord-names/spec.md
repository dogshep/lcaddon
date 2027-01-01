# Feature Specification: Discord names

**Feature Branch**: `030-discord-names`

**Created**: 2027-01-01

**Status**: Approved by Shep on 2027-01-01

**Input**: Shep: "Let's make a way to make sure names in the tool match a discord name. There should be a place to set their discord name if it's not obvious who is who and if someone isn't set yet"

## What it does

A new officer page, **Names**, lists everyone the planner has seen, with their character and their Discord name. Officers only.

- **Found by itself.** Anyone who signed up in Raid-Helper, or reserved on softres.it while logged in there, is matched to their Discord account exactly. Nobody has to do anything.
- **Not set.** The rest, mostly people added by hand, are listed first. An officer picks their Discord name from the server's member list.
- **Likely match.** When a typed name looks like one member's name, the row offers that member. It counts only after an officer selects it.
- **Not in our Discord.** For pugs who never will be, so they leave the list of people to set.
- A pick can be changed or removed. An automatic match from Raid-Helper or softres.it can be changed too, after a warning that it is normally right, and set back (Shep, 2027-01-01).

Once someone added by hand is set to a member who also has signups, **Attendance** shows one row for them instead of two.

Added on 2027-01-01, from Shep: "This matching should help with DMing folks from the discord bot too". The **Sunday reminder** leaves out someone who was added by hand to that night and is set to a member, because they have answered. Nothing else about who gets a DM changes: signups in Raid-Helper are already known by account.

## Requirements

- **FR-001**: **Names** lists every person on any night's signups or rosters once, with their character where known and their Discord name as the server shows it now.
- **FR-002**: People with no Discord name and no "Not in our Discord" mark come first, with how many there are.
- **FR-003**: An officer can set, change and remove the Discord member of anyone, and is warned before changing an automatic match. Members already taken are marked in the list.
- **FR-004**: The planner never saves a Discord ID or name. It saves the same one-way code it uses today.
- **FR-005**: Nothing on this page reaches anyone without an officer link, reviewers included.
- **FR-006**: If Discord can't be read, the page says so and still lists the people.
- **FR-007**: Setting, changing and removing are in the activity log.
- **FR-008**: The Sunday reminder counts a hand-added signup as an answer from the member it is set to.

## Not included

- Members of the server who have never been on a signup.
- Finding people in Warcraft Logs.
- Showing who raids without the **ForeverRaider** role.
- Using a pick in the missing signups message.
- Any new kind of DM.
- Any change for raiders, to the raid page, splits or loot.
