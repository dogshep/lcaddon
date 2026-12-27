# Feature Specification: In-Game Addon

**Feature Branch**: `004-in-game-addon` | **Created**: 2026-12-27 | **Status**: Draft, waiting for Shep's review

**Input**: "In-game addon: bring the rosters into the game and help with invites and groups." Shep also said an addon "would be very helpful" and that Gargul stays the guild's loot addon.

## What this does

Today an officer reads the planner on one screen and types names into the game on another. This feature
copies a night's rosters from the planner with one button, so the game can invite people and put them
in the right groups.

Gargul, which the guild already has, can invite people and sort groups. So this comes in two stages:

1. **Copy for Gargul**: the planner copies each raid in a form Gargul reads. Officers install nothing.
2. **Last Call addon**: a small addon of our own for what Gargul does not do. It shows who is missing
   and, once [005 boss assignments](../../docs/roadmap.md) exists, who has which job.

Inviting and sorting in our own addon is written up as User Story 5. It is built only if Gargul turns
out not to be good enough, or if Shep prefers one addon for everything.

## User Scenarios & Testing

### User Story 1 - The planner knows in-game names (Priority: P1)

Characters in WoW Forever have a first and a last name, and an invite needs both. Signups carry a
Discord nickname. The planner learns the in-game name only when someone reserves on softres.it.

**Why this priority**: every other story needs it, and so does matching loot in 002.

**Independent Test**: open a night where one person has not reserved, enter their in-game name, and see
it again on the next night they sign up for.

**Acceptance Scenarios**:

1. **Given** someone reserved on softres.it, **When** an officer opens the night, **Then** their in-game name is filled in.
2. **Given** someone on a roster has no known in-game name, **When** an officer is about to copy, **Then** the planner lists that person and lets the officer type the name there.
3. **Given** an officer entered a name, **When** that person signs up again with the same character, **Then** the planner still knows it.
4. **Given** an officer's name and softres.it disagree, **When** the night loads, **Then** the officer's name is used.

---

### User Story 2 - Copy a raid into Gargul (Priority: P1) 🎯 First release

An officer presses **Copy for Gargul** on a raid, opens Gargul's raid groups with `/gl groups`, and pastes.

**Why this priority**: this saves the most time on raid night for the least work.

**Independent Test**: copy a raid from a test night, paste it into Gargul, and compare the groups.

**Acceptance Scenarios**:

1. **Given** saved rosters, **When** an officer copies Raid 1, **Then** Gargul shows Raid 1's people in the same groups.
2. **Given** two raids at the same time, **When** each raid leader copies their own raid, **Then** nobody from the other raid is included.
3. **Given** open pug spots, **When** the raid is copied, **Then** the spots stay empty and every other person keeps their group.
4. **Given** unsaved changes on the page, **When** an officer tries to copy, **Then** the planner asks them to save first.

---

### User Story 3 - See who is missing (Priority: P2)

A raid leader pastes the night into the Last Call addon once. While people join, it shows who is in,
who is missing, who is in the wrong group, and who is in the raid but not on the roster.

**Why this priority**: it answers "who are we waiting for?" without switching to the browser.

**Independent Test**: paste a night, join a group with some of its people, and compare the list.

**Acceptance Scenarios**:

1. **Given** the officer copied the night, **When** they paste it, **Then** the addon shows its title, when the rosters were saved, and both raids.
2. **Given** both raids are in the paste, **When** the officer picks theirs, **Then** the addon keeps that choice after a reload.
3. **Given** a raid is forming, **When** someone joins, leaves or changes group, **Then** the list follows without a click.
4. **Given** someone joined on another character, **When** the leader selects them and then the missing person, **Then** the addon treats them as that person for the night.
5. **Given** part of the text is missing, **When** it is pasted, **Then** the addon says so and keeps the night it already had.

---

### User Story 4 - Show boss assignments (Priority: P3, needs 005)

The addon lists each boss's jobs and posts them to raid chat when an officer presses a button.

**Why this priority**: it depends on 005, which decides what a job is.

**Independent Test**: paste a night with jobs and post one boss to raid chat.

**Acceptance Scenarios**:

1. **Given** the planner holds jobs for a boss, **When** the officer opens that boss, **Then** each job shows its people, in turn order when there is one, with the raid mark and instruction.
2. **Given** someone with a job is not in the raid, **When** the officer opens the boss, **Then** that job is marked.
3. **Given** pugs without the addon, **When** the officer posts a boss, **Then** they can read their job in raid chat.
4. **Given** a paste without jobs, **When** it is opened, **Then** the rest of the addon works as before.

---

### User Story 5 - Invite and sort from our addon (Optional)

The raid leader presses **Invite** and then **Sort groups** in the Last Call addon instead of in Gargul.

**Why this priority**: Gargul does this already. Building it again is only worth it if Gargul falls
short in WoW Forever, or if one window for everything matters more.

**Independent Test**: with a few guild members, invite a small test raid and sort it.

**Acceptance Scenarios**:

1. **Given** nobody has been invited, **When** the leader presses Invite, **Then** the group becomes a raid when needed and everyone missing gets one invite.
2. **Given** someone was offline or declined, **When** the leader presses Invite again, **Then** only people who are still missing are invited.
3. **Given** everyone is in, **When** the leader presses Sort groups, **Then** each person moves to their planned group.
4. **Given** the raid is in combat, **When** the leader presses Sort groups, **Then** the addon says it must wait and moves nobody.
5. **Given** someone is not on the roster, **When** groups are sorted, **Then** they are never removed from the raid.

### Edge Cases

- Two people share a first name: the full name decides, and a first name alone counts only when it fits one person.
- An officer changes the rosters after the paste: the addon shows when its copy was saved, so an old copy is easy to spot.
- The leader is on the roster: they are never invited and count as present.
- A 40-player Onyxia night has eight groups, and a 10-player raid has two.
- Names contain accents, apostrophes or different capital letters.
- Starting a new group resets the game's loot method to Group Loot, so the officer guide says to set loot after inviting.
- The raid leader disconnects: another officer pastes the same text and carries on.

## Requirements

### Functional Requirements

- **FR-001**: The planner MUST keep one in-game name per signup, filled from softres.it and editable by officers.
- **FR-002**: The planner MUST list rostered people without an in-game name before copying, and MUST still allow copying without them.
- **FR-003**: Officers MUST be able to copy one raid in a form Gargul's raid groups accept.
- **FR-004**: Copies MUST come from saved rosters.
- **FR-005**: Officers MUST be able to copy a whole night for the Last Call addon in one press.
- **FR-006**: The addon MUST check that a paste is complete and MUST NOT replace a good night with a broken one.
- **FR-007**: The addon MUST show missing, extra and misplaced people for the chosen raid.
- **FR-008**: The addon MUST skip kinds of information it does not know, so the planner can add more without breaking older copies.
- **FR-009**: The addon MUST post to chat only when an officer presses a button.
- **FR-010**: The addon MUST NOT handle loot, rolls or reserves. Gargul does that.
- **FR-011**: The addon MUST NOT remove anyone from a raid.
- **FR-012**: Raiders and pugs MUST NOT need the addon.
- **FR-013**: The copied text MUST NOT contain Discord IDs, officer notes, officer links or reserves.
- **FR-014**: Raids, sizes and jobs MUST come from the pasted text, not from the addon's code.

### Key Entities

- **In-game name**: a character's full name, tied to a signup, with where it came from.
- **Night copy**: one night's raids, groups, bench and, later, jobs, with the time the rosters were saved.
- **Chosen raid**: which raid this officer is leading tonight.

## Success Criteria

- **SC-001**: An officer goes from the planner to a filled-in raid in Gargul in under 30 seconds.
- **SC-002**: A 20-player raid is invited and in its planned groups without typing a name, apart from pugs.
- **SC-003**: Every rostered person with an in-game name gets the correct invite on the first real night.
- **SC-004**: A raid leader can name everyone who is missing within 5 seconds of opening the addon.
- **SC-005**: A new raid type needs no new version of the addon.

## Assumptions

- Only officers install the addon. Shep can change this (question 3 in the pull request).
- Officers play on a computer with the planner open in a browser.
- Addons cannot read websites, so copying and pasting is the way in.
- Nothing is sent back from the addon to the planner here. Attendance and loot belong to 002.

## Out of Scope

Loot, reserves, attendance export, combat warnings, sharing between officers' addons, other guilds and other versions of WoW.
