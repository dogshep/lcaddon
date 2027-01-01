# Feature Specification: Sunday signup reminder

**Feature Branch**: `028-signup-reminders`

**Created**: 2027-01-01

**Status**: Approved by Shep on 2027-01-01, who named the role **ForeverRaider**

**Input**, from Shep on 2027-01-01, replacing the first plan (a bot that filled the role, with Raid-Helper sending the reminder):

- "Officers will create the role to ping, but we will want to have the bot DM folks on Sunday mid day if they haven't signed up, marked tentative or absent, for raids"
- "This is ONLY for tues/thurs raids"
- "We'll manually control who has the role instead of the bot"
- "It should only ping people who haven't signed up already, not the whole role"

## In short

On Sunday at noon Eastern, our own Discord bot sends one DM to each person in the raider role who hasn't answered that week's Tuesday or Thursday signup. Officers make the role and decide who is in it. The bot never changes roles and never posts in a channel.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Only those who haven't answered get a DM (Priority: P1)

**Independent Test**: Four people have the role. One signs up for both raids, one marks Tentative for both, one answers only Tuesday, one does nothing. Only the last two get a DM, and the third one's names Thursday only.

**Acceptance Scenarios**:

1. **Given** someone in the role with no answer on either signup, **When** it is Sunday noon, **Then** they get one DM naming both raids, with their times and a link to each signup.
2. **Given** any answer on a signup (signed up, late, bench, tentative, absent or maybe), **Then** that raid is not in their DM. With both answered, they get nothing.
3. **Given** someone without the role, **Then** they get nothing.
4. **Given** a 10-player raid, Onyxia or any night outside the weekly Tuesday and Thursday raids, **Then** it is never mentioned.
5. **Given** Raid-Helper can't be read, **Then** nothing is sent from old data. It is tried again that day.

---

### User Story 2 - Officers set it up and can see who it reaches (Priority: P1)

An officer opens **Settings**, then **Discord**, picks the role, and turns the reminder on.

**Acceptance Scenarios**:

1. **Given** a role is picked, **When** the officer selects **Who would get it now**, **Then** they see the names and which raids, and nothing is sent.
2. **Given** the reminder is off, which is how it starts, **Then** nobody gets a DM.
3. **Given** no bot key is saved, **Then** Settings says what is missing, and everything else works as before.
4. **Given** a raider or a reviewer, **Then** none of this is shown or sent to them.

---

### User Story 3 - Officers know it went out (Priority: P2)

1. **Given** the reminders went out, **Then** the activity log says to how many, names who was messaged, and names anyone the bot couldn't reach.
2. **Given** someone gets a DM, **Then** it says replies aren't read and to message an officer with any questions (Shep, 2027-01-01).

## Requirements *(mandatory)*

- **FR-001**: The bot MUST only read the server's roles and members and send this DM. It MUST NOT change roles, post in channels or read messages. It needs no permissions.
- **FR-002**: Each person MUST get at most one DM per Sunday, also after a failure and a retry.
- **FR-003**: Nothing MUST be sent between 11 PM and 8 AM Eastern, or on any day but Sunday. If Sunday is missed, that week has no reminder.
- **FR-004**: The signups MUST be read at the time of sending.
- **FR-005**: Discord IDs MUST NOT be saved or logged. Who already got one is kept as the planner's one-way codes.
- **FR-006**: The bot key MUST be saved only in Azure, and MUST NOT appear in the site, the log or the repository.
- **FR-007**: It MUST cost nothing.

## What raiders notice

People the officers put in the role, who haven't answered, get one DM on Sunday around noon. Pressing Tentative or Absence on the signup counts as an answer. Nothing else changes.

## Out of scope

Filling or changing the role, reminders on other days or for other raids, and the ping when signups post, which is already built.

## Open questions, with what the plan assumes

1. **Answered Tuesday but not Thursday**: they are reminded about Thursday only.
2. **A skipped or moved week**: if there is only one of the two signups, the DM names that one.
3. **The DM says**: "We don't have your answer for these raids yet: (raids and links). Please sign up, or mark Tentative or Absence."
