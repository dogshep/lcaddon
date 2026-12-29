# Feature Specification: Missing signups

**Feature Branch**: `019-missing-signups`

**Created**: 2026-12-29

**Status**: Approved by Shep on 2026-12-29

**Input**: Shep liked that oxm.gg "keeps track of people who generally raid but didn't sign up or do SRs". On how to do it: "Recent raids make most sense. A full list of anyone who HAS raided with us and attendance would also be good in a simple table. Nudging them a copy message is easiest with the ping."

## What exists today

- **Signups** says how many people have no reserves, and the Discord roster post marks them with an X. Nothing shows who usually raids and hasn't signed up.
- **Attendance** has a table of who raided, was benched or was absent, one column per night. It opens on the last 8 weeks and leaves out people seen once, so it isn't a full list.
- The planner turns each Discord user into a one-way code and never saves the ID, so it can't tag anyone from what it has saved.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See who is missing (Priority: P1)

An officer opens **Signups** on a raid night. One line says how many regulars haven't signed up and how many people have no reserves. Selecting it shows the names.

**Independent Test**: Finish two nights in different weeks, then make a night that one regular skipped, one declined and one signed up for without reserves. Only the first is under **Not signed up**, and only the last is under **No reserves yet**.

**Acceptance Scenarios**:

1. **Given** a [regular](#who-is-a-regular) with no signup on this night, **When** an officer opens the line, **Then** they are under **Not signed up** with how many recent weeks they raided.
2. **Given** a regular who signed up as absent, maybe, late or bench, or with an alt, **When** the list is shown, **Then** they are not under **Not signed up**, because they answered.
3. **Given** someone who is coming and has no reserves, **When** the night has a softres.it sheet, **Then** they are under **No reserves yet**, regular or not.
4. **Given** a regular who reserved but didn't sign up, **When** the list is shown, **Then** their row also says "has reserves".
5. **Given** a raider's page, **When** it loads, **Then** neither the line nor its data is there.

---

### User Story 2 - Nudge them with one message (Priority: P1)

The officer selects **Copy message** and pastes it in Discord, where it tags exactly those people.

**Independent Test**: Copy both messages on a night with someone who has no known Discord user. The text tags everyone else, and the page names the one it can't tag.

**Acceptance Scenarios**:

1. **Given** names under **Not signed up**, **When** the officer selects **Copy message**, **Then** the copied text tags them, names the raid and its time, and links to the signup.
2. **Given** names under **No reserves yet**, **When** the officer selects its **Copy message**, **Then** the text tags them and links to the softres.it sheet.
3. **Given** someone whose Discord user can't be found, **When** the message is copied, **Then** their plain name is in it, and the page says who won't be tagged.
4. **Given** a copied message, **When** nothing is pasted, **Then** nobody was notified. The planner itself posts nothing.

The messages:

> @Orla @Pike We don't have your signup for Hyjal Summit, Tuesday, January 5, 8:00 PM Eastern. Can you make it? Please sign up either way: (link)

> @Jude @Uma You're signed up for Hyjal Summit, Tuesday, January 5, 8:00 PM Eastern, but have no soft reserves yet: (link)

---

### User Story 3 - Everyone who has raided with us (Priority: P1)

An officer opens **Attendance** and sees one simple table of everyone who ever raided with the guild.

**Independent Test**: Finish nights with a regular, a pug who came once and someone who only ever signed up. The first two are in the table with the right numbers and the third is not.

**Acceptance Scenarios**:

1. **Given** finished nights, **When** the page opens, **Then** the **Everyone** tab lists each person who raided at least once, with class, times raided, benched and absent, and the date they last raided.
2. **Given** the table, **When** a heading is selected, **Then** it sorts by that. **Find** narrows it by name or class.
3. **Given** a row, **When** the name is selected, **Then** their nights are listed with the reasons, as today.
4. **Given** the **By night** tab, **When** it is opened, **Then** today's table is there unchanged.

---

### User Story 4 - Leave someone out (Priority: P2)

Someone quit or is away for a month. The officer selects **Stop listing** beside their name.

**Acceptance Scenarios**:

1. **Given** someone was taken off, **When** any later night opens, **Then** they are not under **Not signed up**. A line below the list names them with **List again**.
2. **Given** they come back and become a regular again with raids from that night on, **When** they miss a signup, **Then** they are listed again without anyone changing a setting.

## Who is a regular

Someone who **raided in at least 2 of the last 4 raid weeks**.

- Weeks come from finished nights before this one. A week without a raid is skipped, so a holiday doesn't empty the list.
- Only raids of the same size as this night's count. Missing a 10-player night says nothing about someone who only does 20-player raids, and a new 20-player raid has regulars from its first week.
- Both nights of a week count as one week.
- While there is only one finished week, raiding in it is enough. So Tuesday's raiders can be listed for Thursday right after the first finished raid.
- Alts count for their main, and people are joined the way Attendance joins them.

### Edge Cases

- No finished night of that size yet: the line only counts people without reserves.
- Nobody is missing: the line says "Nobody is missing".
- A night without a Raid-Helper signup: people added by hand or from the softres.it sheet count as signed up. The message asks people to answer in Discord and has no signup link.
- A person added by hand can't be tagged unless Attendance already joins them to a Discord user.
- A regular was a pug for two weeks: they are listed until the weeks pass or an officer selects **Stop listing**.
- Someone signs up after the message was copied: the list updates with the page, and the officer copies again.
- The night is finished: the line is gone.
- More people than fit one Discord message (2,000 characters): 40 tags and the text take about 1,200, so one message is enough for the largest raid.

## Requirements *(mandatory)*

- **FR-001**: The list MUST be inside **Signups**, closed at first, and only sent to officers.
- **FR-002**: Regulars MUST follow the rule above and MUST be worked out from finished nights when the page loads. There is no list to maintain.
- **FR-003**: **Copy message** MUST produce text that tags people when it is pasted in Discord. The planner MUST NOT post or send it.
- **FR-004**: Discord IDs MUST NOT be saved or logged. They are read again from Raid-Helper and softres.it when an officer selects **Copy message**, and only that officer's browser receives them.
- **FR-005**: If those sites can't be read, the message MUST still be copied with plain names, and the page MUST say who won't be tagged.
- **FR-006**: **Everyone** MUST be the first tab of Attendance, for officers only, and MUST show counts without a percentage, score or rank, as in 017.
- **FR-007**: **Stop listing** and **List again** MUST be in the activity log.
- **FR-008**: Being missing MUST NOT change splits, spots or loot.

## Success Criteria *(mandatory)*

- **SC-001**: An officer goes from the raid page to a copied message in 3 selections.
- **SC-002**: The full list answers "has this person raided with us, and when last?" in under 10 seconds.
- **SC-003**: Raiders have nothing new to do, and their pages don't change.
- **SC-004**: It adds no paid service, no bot and no Discord permission.

## Assumptions

- Officers finish each night. A raid nobody finishes makes no regulars.
- Old signups and sheets can still be read for a few weeks. This could not be tested before release, because the planner's own signups are only days old. If one can't be read, FR-005 applies.

## Out of scope

A button that posts in Discord by itself, automatic reminders, private messages, and reasons for being away. The first two can come later if the list proves right.
