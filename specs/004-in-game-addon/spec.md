# Feature Specification: In-Game Addon

**Feature Branch**: `004-in-game-addon` | **Created**: 2026-12-27 | **Status**: Draft, waiting for Shep's review

**Input**: "In-game addon: bring the rosters into the game and help with invites and groups." Later the same day Shep added: "Gargul allows for easy loot master handling. We want our addon to do the same."

## What this does

One small addon, named Last Call after the guild, that runs a raid night from a single paste:

1. **Raid**: who is missing, invites, and groups.
2. **Loot**: roll out an item, see who reserved it, award it, and send the list of awards back to the planner.
3. **Jobs**: boss assignments, once [005](../../docs/roadmap.md) exists.

Gargul stays installed as the backup until our loot part has worked on real raids. Only one of the two
hands out loot on a given night.

Shep confirmed on 2026-12-27 that our addon takes over everything the guild uses Gargul for, in steps:
invites and groups first, then loot.

## User Scenarios & Testing

### User Story 1 - The planner knows in-game names (Priority: P1)

Characters in WoW Forever have a first and a last name, and an invite needs both. Signups carry a
Discord nickname. The planner learns the in-game name only when someone reserves on softres.it.

**Why this priority**: invites, reserves and loot history all need it.

**Independent Test**: enter an in-game name for someone who has not reserved, and see it again on the next night they sign up for.

**Acceptance Scenarios**:

1. **Given** someone reserved on softres.it, **When** an officer opens the night, **Then** their in-game name is filled in.
2. **Given** someone on a roster has no known in-game name, **When** an officer is about to copy, **Then** the planner lists that person and lets the officer type the name there.
3. **Given** an officer entered a name, **When** that person signs up again with the same character, **Then** the planner still knows it.
4. **Given** an officer's name and softres.it disagree, **When** the night loads, **Then** the officer's name is used.

---

### User Story 2 - See who is missing (Priority: P1) 🎯 First release, with Story 3

An officer presses **Copy for addon** in the planner and pastes once in the game. While people join, the
addon shows who is in, who is missing, who is in the wrong group, and who is not on the roster.

**Why this priority**: everything else in the addon starts from this paste.

**Independent Test**: paste a night, join a group with some of its people, and compare the list.

**Acceptance Scenarios**:

1. **Given** the officer copied the night, **When** they paste it, **Then** the addon shows its title, when it was copied, and both raids.
2. **Given** both raids are in the paste, **When** the officer picks theirs, **Then** the addon keeps that choice after a reload.
3. **Given** a raid is forming, **When** someone joins, leaves or changes group, **Then** the list follows without a click.
4. **Given** someone joined on another character, **When** the leader selects them and then the missing person, **Then** the addon treats them as that person for the night.
5. **Given** part of the text is missing, **When** it is pasted, **Then** the addon says so and keeps the night it already had.
6. **Given** unsaved changes in the planner, **When** an officer tries to copy, **Then** the planner asks them to save first.

---

### User Story 3 - Invite and sort (Priority: P1)

The raid leader presses **Invite**, then **Sort groups**.

**Why this priority**: typing 20 full names is the slowest part of starting a raid.

**Independent Test**: with a few guild members, invite a small test raid and sort it.

**Acceptance Scenarios**:

1. **Given** nobody has been invited, **When** the leader presses Invite, **Then** the group becomes a raid when needed and everyone missing gets one invite.
2. **Given** someone was offline or declined, **When** the leader presses Invite again, **Then** only people who are still missing are invited.
3. **Given** everyone is in, **When** the leader presses Sort groups, **Then** each person moves to their planned group.
4. **Given** the raid is in combat, **When** the leader presses Sort groups, **Then** the addon says it must wait and moves nobody.
5. **Given** someone is not on the roster, **When** groups are sorted, **Then** they stay in the raid.

---

### User Story 8 - Set everyone's role (Priority: P2, with Story 3)

The raid leader or an assistant presses **Set roles**, and everyone in the raid who is on the roster gets the tank, healer or damage role the planner has for them (Shep, 2026-12-29).

**Why this priority**: WoW Forever marks people as damage by itself, and addons that show raid frames use the role to find tanks and healers.

**Independent Test**: with one other person, press Set roles, change one role by hand, and press it again.

**Acceptance Scenarios**:

1. **Given** the raid is formed, **When** the leader presses Set roles, **Then** each rostered person gets their planned role, tanks first.
2. **Given** nobody presses the button, **When** people join, the raid starts or a boss dies, **Then** the addon changes no role.
3. **Given** a person is in the group, **When** the leader selects them in the window, **Then** the leader can pick Tank, Healer or Damage for them.
4. **Given** someone's role was changed after the addon set it, by anyone and in any way, **When** the leader presses Set roles again, **Then** that change stays.
5. **Given** the raid is in combat, **When** the leader presses Set roles, **Then** the addon says it must wait and changes nothing.
6. **Given** the game refuses a role, **When** the addon is done, **Then** it names the person, so the leader can set it by hand.
7. **Given** a pug is not on the roster, **When** Set roles is pressed, **Then** their role stays as it is.

---

### User Story 9 - Ask who the Master Looter is (Priority: P3)

Anyone types `!ml` in raid or party chat, and one copy of the addon answers there with the Master Looter's name (Shep, 2026-12-29).

**Why this priority**: the game shows nobody who the Master Looter is. Officers see it in the addon's window, but raiders have no addon.

**Independent Test**: in a group with two copies of the addon, someone without it types `!ml`.

**Acceptance Scenarios**:

1. **Given** someone is Master Looter, **When** anyone types `!ml` or `!ML`, **Then** the chat gets one line, such as "Master Looter: Anna Tester".
2. **Given** Master Looter is off, **When** someone asks, **Then** the answer says so.
3. **Given** several people have the addon, **When** someone asks, **Then** only one copy answers, also when the raid leader has no addon.
4. **Given** people ask again within ten seconds, **When** it was just answered, **Then** nothing more is posted.
5. **Given** a boss fight in which the game blocks addon chat, **When** someone asks, **Then** nothing happens, also not afterwards.

---

### User Story 4 - Hand out loot (Priority: P2)

A boss dies. The loot master opens the body and sees each item with the people in the raid who reserved
it. They start a roll, people type `/roll`, and the loot master awards the item with one press.

**Why this priority**: Shep asked for it, and it uses the most raid time after invites. Gargul covers it until this is ready.

**Independent Test**: alone, use `/lc loot test` with made-up items and rolls. Then use real items with a small group.

**Acceptance Scenarios**:

1. **Given** a boss dropped items, **When** the loot master opens the body, **Then** the addon lists the items worth rolling for, each with its reservers who are in the raid.
2. **Given** one person in the raid reserved an item, **When** the loot master looks at it, **Then** the addon suggests that person and needs no roll.
3. **Given** several people reserved it, **When** the loot master starts the roll, **Then** raid chat names them, and only their rolls count.
4. **Given** nobody reserved it, **When** the roll starts, **Then** `/roll` counts as main spec and `/roll 99` as off-spec, and any main spec roll beats every off-spec roll.
5. **Given** someone rolls twice, **When** rolls are listed, **Then** only the first one counts, and the second is shown as ignored.
6. **Given** the time ran out, **When** the rolls are in, **Then** the highest valid roll is on top, ties are marked, and nothing is awarded until the loot master presses **Award**.
7. **Given** the body is still open, **When** the loot master awards, **Then** the item goes to the winner. **Given** the loot master already holds the item, **Then** it goes on a list of items to trade, with who gets each and how long it can still be traded.
8. **Given** items wait on that list, **When** a trade opens with a winner, whoever opened it, **Then** the addon puts that person's items in the window, and the loot master only has to accept.
9. **Given** a wrong award, **When** the loot master takes it back, **Then** the item can be rolled again and the record no longer counts.
10. **Given** an item nobody wants, **When** the loot master presses **Disenchant**, **Then** it is recorded as disenchanted.
11. **Given** the loot master chose a person to hold some kinds of loot, **When** the loot master opens a body, **Then** items of those kinds that nobody reserved go to that person, and nobody else needs an addon or has to accept anything.
12. **Given** pugs without any addon, **When** items are rolled, **Then** they take part by typing `/roll`.

---

### User Story 5 - Send the loot to the planner (Priority: P2, with Story 4)

After the raid, the loot master presses **Copy loot** and pastes it on the raid night's page, in the same box as Gargul's export.

**Why this priority**: awards made in our addon would otherwise be missing from loot history (002).

**Independent Test**: award three test items, paste them on a test night, and paste them again.

**Acceptance Scenarios**:

1. **Given** awards from tonight, **When** the loot master pastes them, **Then** the planner lists each item and winner under the right raid without asking which night it was.
2. **Given** the loot master changed during the raid, **When** both paste, **Then** every award appears once.
3. **Given** an award was taken back after the first paste, **When** the loot master pastes again, **Then** the planner offers to remove it.

---

### User Story 7 - Anyone can send the loot (Priority: P2, with Story 5)

The loot master's addon shares each award with everyone in the raid who has the addon. If the loot master
forgets to copy the loot, someone else presses **Copy loot** and pastes the same list.

**Why this priority**: Shep said on 2026-12-27 that officers forget to export loot.

**Independent Test**: with two people who have the addon, award three test items. The second person copies and pastes them.

**Acceptance Scenarios**:

1. **Given** two people in the raid have the addon, **When** the loot master awards an item, **Then** both hold the award, with no button pressed.
2. **Given** someone joined late or reloaded, **When** they are back in the raid, **Then** they receive the awards they missed, even if the loot master has left.
3. **Given** an award is taken back, **When** others have it, **Then** it is taken back for them too.
4. **Given** a boss fight is on, **When** something has to be shared, **Then** it waits and is sent after the fight.
5. **Given** two people paste the same night, **When** the planner reads the second paste, **Then** nothing is listed twice.
6. **Given** a raid has ended and nobody in it copied the loot, **When** someone who holds it leaves the raid or logs in later, **Then** the addon reminds them. Once anyone in the raid has copied it, nobody else there is reminded.

---

### User Story 6 - Show boss assignments (Priority: P3, needs 005)

The addon lists each boss's jobs and posts them to raid chat when an officer presses a button.

**Why this priority**: it depends on 005, which decides what a job is.

**Independent Test**: paste a night with jobs and post one boss to raid chat.

**Acceptance Scenarios**:

1. **Given** the planner holds jobs for a boss, **When** the officer opens that boss, **Then** each job shows its people, in turn order when there is one, with the raid mark and instruction.
2. **Given** someone with a job is not in the raid, **When** the officer opens the boss, **Then** that job is marked.
3. **Given** pugs without the addon, **When** the officer posts a boss, **Then** they can read their job in raid chat.
4. **Given** a paste without jobs, **When** it is opened, **Then** the rest of the addon works as before.

### Edge Cases

- Two people share a first name: the full name decides, and a first name alone counts only when it fits one person.
- An officer changes the rosters or someone changes a reserve after the paste: the addon shows how old its copy is, and a new paste keeps tonight's awards.
- A pug reserved on softres.it but is not on the roster: their reserve still counts, because reserves are read from the whole sheet.
- Someone reserved but is in the other raid tonight: they are not in this group, so they are not shown.
- The same item drops twice: each copy is rolled on its own, and someone who won the first is marked.
- The loot master's bags are full, the winner is too far away, or the game refuses the award: the item stays unawarded and the addon says why.
- The game closes unexpectedly: the game saves addon data only on logout or reload, so awards since then can be lost. The planner lets officers add those by hand.
- Gargul is also running: the addon warns once that only one of the two should hand out loot.
- Starting a new group resets the game's loot method to Group Loot, so the addon shows the current method and the raid leader can set Master Looter from there.
- A 40-player Onyxia night has eight groups, and a 10-player raid has two.

## Requirements

### Functional Requirements

**Planner**

- **FR-001**: The planner MUST keep one in-game name per signup, filled from softres.it and editable by officers.
- **FR-002**: The planner MUST list rostered people without an in-game name before copying, and MUST still allow copying without them.
- **FR-003**: Officers MUST be able to copy a whole night, from saved rosters and freshly read reserves, in one press.
- **FR-004**: The copied text MUST NOT contain Discord IDs, officer notes or officer links.

**Raid**

- **FR-005**: The addon MUST check that a paste is complete and MUST NOT replace a good night with a broken one.
- **FR-006**: The addon MUST show missing, extra and misplaced people for the chosen raid.
- **FR-007**: The addon MUST invite missing people and sort groups only when the leader presses the button, and MUST NOT remove anyone from a raid.
- **FR-023**: The addon MUST set roles only when the leader or an assistant presses a button, never by itself, and never during a fight.
- **FR-024**: The leader and assistants MUST be able to pick another role for anyone in the group, and **Set roles** MUST keep every role that was changed since the addon set it.
- **FR-025**: The addon MUST answer `!ml` in raid and party chat with the Master Looter's name, with one answer per question however many copies there are, and at most one every ten seconds.

**Loot**

- **FR-008**: The addon MUST show who in the raid reserved an item, and MUST count only their rolls when anyone did.
- **FR-009**: The addon MUST keep main spec and off-spec rolls apart and count each person's first roll only.
- **FR-010**: The addon MUST NOT award, trade or disenchant anything until the loot master presses a button. The exceptions are FR-018, FR-026, and putting items in a trade window that is already open (FR-022). The addon MUST NOT accept a trade.
- **FR-011**: The loot master MUST be able to award to someone other than the suggested winner, and to take an award back.
- **FR-012**: The addon MUST keep a list of awarded items that still have to be traded.
- **FR-022**: When a trade opens with someone who has items on that list, the addon MUST put those items in the window, up to the six it holds. It MUST only do so while the trade window is open, MUST only use the awarded items, and the loot master MUST be able to turn it off. A **Trade** button on the list MUST open the trade with a winner who is close enough. Awarding an item from the bags MUST open that trade too, within the same press, unless a fight or another trade is on. The loot master MUST be able to turn that off (Shep, 2026-12-31).
- **FR-018**: The loot master MUST be able to choose a person who automatically receives unreserved items of the qualities the loot master picks. It MUST be off until they turn it on, MUST skip reserved and legendary items, and MUST turn off when the group ends.
- **FR-026**: The Master Looter MUST be able to turn on keeping all loot, which moves everything on a body they open to their own bags without recording a winner, reserved and legendary items included. It MUST be off until they turn it on (Shep, 2026-12-30: the guild hands out loot at the end of the raid).
- **FR-019**: The raid leader MUST be able to make anyone in the group the Master Looter.
- **FR-020**: The addon MUST share awards with others in the raid who have it, as the [loot sharing contract](./contracts/loot-sharing.md) says, and anyone who holds a raid's awards MUST be able to copy them.
- **FR-021**: The addon MUST remind people who hold loot that nobody has copied yet.
- **FR-013**: The addon MUST export awards in the [loot text](./contracts/loot-text.md) that 002 reads.

**Everything**

- **FR-014**: Raiders and pugs MUST NOT need the addon.
- **FR-015**: The addon MUST post to chat only as a result of an officer's press.
- **FR-016**: Raids, sizes, reserves and jobs MUST come from the pasted text, not from the addon's code.
- **FR-017**: The addon MUST skip kinds of information it does not know, so the planner can add more without breaking older copies.

### Key Entities

- **In-game name**: a character's full name, tied to a signup.
- **Night copy**: one night's raids, groups, bench, reserves and, later, jobs, with the time it was copied.
- **Roll**: one item, its reservers, the rolls that came in, and how it ended.
- **Award**: item, winner or disenchanted, time, main or off-spec, and an id that never changes.

## Success Criteria

- **SC-001**: A 20-player raid is invited and in its planned groups without typing a name, apart from pugs.
- **SC-002**: A raid leader can name everyone who is missing within 5 seconds of opening the addon.
- **SC-003**: From opening a boss to the last award takes no longer than it does with Gargul.
- **SC-004**: Over the first three raids, no item goes to someone who did not roll or reserve it, unless the loot master chose that.
- **SC-005**: Every award reaches the planner under the right night and raid, with no retyping.
- **SC-006**: A new raid type needs no new version of the addon.

## Assumptions

- Only officers install the addon. Sharing helps only when at least two people in a raid have it.
- Loot rules are the guild's: soft reserves only, no hard reserves, two per person, no duplicates. Shep confirmed `/roll` for main spec and `/roll 99` for off-spec on 2026-12-27.
- Addons cannot read websites, so copying and pasting is the way in and out.
- Item value, gold bids and loot councils are not used by the guild.

## Out of Scope

Gold bid runs, loot council votes, wishlists from other sites, automatic rolling, roll bonuses, combat warnings, sharing rosters or anything but loot between addons, sending loot to the website without pasting, other guilds and other versions of WoW.
