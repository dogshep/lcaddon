# Feature Specification: Raider role and signup reminders

**Feature Branch**: `028-raider-role`

**Created**: 2027-01-01

**Status**: Waiting for Shep's approval

**Input**: Shep wants a DM reminder for people who haven't signed up. The WoW Forever role in HereForever includes people who don't raid, so: "Thoughts on a bot that controls a single role and can add people automatically if they've raided in the last 2 out of 4 weeks?" Then: "Ya let's do that."

## In short

- The planner gets a small Discord bot that does one thing: it looks after a **Raider** role.
- **Raid-Helper sends the DM reminder**, to Raiders who haven't answered. It already can, without Premium. Our bot sends no messages.
- The ping when signups post is separate work and is not part of this plan.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Raiders get a reminder (Priority: P1)

A Raider who hasn't answered a signup gets one DM from Raid-Helper the day before the raid.

**Independent Test**: On a test signup, three people have the Raider role. One signs up, one presses Absence, one does nothing. Only the third gets a DM.

**Acceptance Scenarios**:

1. **Given** a Raider with no answer on a signup, **When** it is 24 hours before the raid, **Then** they get one DM with the raid, its time and a link to the signup.
2. **Given** anyone who pressed any button, Absence included, **Then** they get nothing.
3. **Given** someone without the Raider role, **Then** they get nothing.

---

### User Story 2 - The role fills itself (Priority: P1)

When an officer finishes a raid night, everyone who now counts as a regular gets the Raider role.

**Independent Test**: Finish nights in two weeks. Someone who raided in both has the role afterwards. Someone who raided in one of the two does not.

**Acceptance Scenarios**:

1. **Given** someone raided in 2 of the last 4 raid weeks, **When** a night is finished, **Then** they get the role, and the activity log names them.
2. **Given** only one finished raid week exists, **Then** raiding in it is enough, as on the missing signups list.
3. **Given** a regular who can't be matched to a Discord member, **Then** the page lists them for an officer to add by hand in Discord.
4. **Given** Discord is down or refuses, **Then** the night is still finished, and the page says the role is not up to date, with **Try again**.

---

### User Story 3 - Officers decide who leaves (Priority: P2)

An officer opens **Attendance**, then **Raider role**, and sees who has the role, who should get it and who has stopped raiding.

**Acceptance Scenarios**:

1. **Given** a Raider who has raided with us before but in none of the last 4 raid weeks, **Then** they are under **Stopped raiding**, with **Remove** and **Keep**. Nothing is removed until an officer selects **Remove**.
2. **Given** an officer selected **Remove**, **Then** they lose the role and are not added again until they are a regular from raids after that day.
3. **Given** an officer gave someone the role by hand in Discord and they have never raided, **Then** the planner never suggests removing them.
4. **Given** a raider or a reviewer, **Then** none of this is shown or sent to them.

---

### User Story 4 - Set it up once (Priority: P1)

After Shep has added the bot, an officer picks the Raider role from a list in **Settings**, under **Discord**.

**Acceptance Scenarios**:

1. **Given** no bot key is saved, **Then** Settings says what is missing, and everything else works as before.
2. **Given** a role that can moderate or manage the server, or that the bot can't give, **Then** it can't be chosen, and the page says why.

## Who counts

- **Added**: raided in at least 2 of the last 4 raid weeks, in finished guild nights of any raid size. While only one finished week exists, that one is enough. Both nights of a week count once. Alts count for their main.
- **Suggested for removal**: has raided with us before, but in none of the last 4 raid weeks.
- A week without a raid is skipped, so a holiday removes nobody.

## Requirements *(mandatory)*

- **FR-001**: The bot MUST only add and remove the one chosen role. It MUST NOT send, read or delete messages, and its only permission is **Manage Roles**.
- **FR-002**: Adding is automatic when a night is finished or its attendance is corrected. Removing MUST need an officer.
- **FR-003**: Discord IDs MUST NOT be saved or logged. Members are read from Discord when needed and matched to the planner's one-way codes.
- **FR-004**: The bot key MUST be saved only in Azure, and MUST NOT appear in the site, the log or the repository.
- **FR-005**: A person MUST get at most one reminder in any 24 hours, even when two raids are that close. Only the first of them gets a reminder.
- **FR-006**: Reminders MUST be on or off for each weekly raid in Settings, and off until an officer turns them on.
- **FR-007**: It MUST cost nothing.
- **FR-008**: A reminder MUST NEVER go out between 11 PM and 8 AM Eastern (Shep, 2027-01-01). If 24 hours before the raid falls in those hours, it goes at 10 PM the evening before that.

## What raiders notice

Regulars get a Raider role in Discord. Raiders who haven't answered get one DM from Raid-Helper the day before. Nothing else changes, and they have nothing new to set up. Pressing Absence stops that raid's reminder.

## Success Criteria *(mandatory)*

- **SC-001**: After the one-time setup, officers do nothing for a weekly raid's reminders to go out.
- **SC-002**: No reminder reaches someone who isn't a Raider or who already answered.

## Out of scope

Our own DMs, pings in channels, changing any other role, removing people automatically, and the ping when signups post.

## Open questions, with what the plan assumes

1. **Someone who signed up Tuesday but not Thursday** gets Thursday's reminder. Pressing Absence is their answer.
2. **10-player raids count** toward the role, like Hyjal.
3. **The reminder goes out 24 hours before** the raid, so at 8 PM the evening before. An officer who runs `/unsigned` by hand in Discord is not held to the quiet hours.
