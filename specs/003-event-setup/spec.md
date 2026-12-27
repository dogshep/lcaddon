# Feature Specification: Event Setup and Weekly Schedule

**Feature Branch**: `003-event-setup`

**Created**: 2026-12-27

**Status**: Approved by Shep on 2026-12-27

**Input**: User description: "Have this tool create the softres and Raid-Helper links instead of relying on us making them manually for a new raid night. The end goal is scheduled raids auto posting."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a raid night with one button (Priority: P1)

An officer picks the raid, date and time, checks a preview and presses Create. The tool
posts the Raid-Helper signup in Discord, makes the softres.it sheet and opens the raid
night page with both already linked.

**Why this priority**: It removes the manual work for every raid night, and the weekly schedule is built on it.

**Independent Test**: Create a night in a private test channel. Check that the event, sheet and page all show the same raid, date and time.

**Acceptance Scenarios**:

1. **Given** a finished one-time setup, **When** an officer creates a Hyjal Summit night, **Then** one event is posted, one Horde Hyjal Summit sheet with 2 reserves per character exists, and the raid night page links both.
2. **Given** the event is posted, **When** a raider reads it in Discord, **Then** it links the softres.it sheet and the raid night page.
3. **Given** an officer already made an event or sheet by hand, **When** they plan a night, **Then** they can still paste those links as they do today.
4. **Given** the form is filled in, **When** the officer has not yet confirmed the preview, **Then** nothing has been posted.
5. **Given** the event was made but the sheet was not, **When** the page opens, **Then** it says so and asks for a sheet link, and no second event is posted.

---

### User Story 2 - Use one sheet for Tuesday and Thursday (Priority: P1)

Thursday's signup uses the sheet made for Tuesday, so reserves carry over.

**Why this priority**: The two nights continue the same raid. A second sheet would split the week's reserves.

**Independent Test**: Create a Tuesday night, then a Thursday night that shares its sheet. Both pages show the same reserves.

**Acceptance Scenarios**:

1. **Given** Tuesday's sheet exists, **When** Thursday is created, **Then** no new sheet is made, and Thursday's event and page link Tuesday's sheet.
2. **Given** Tuesday was skipped that week, **When** Thursday is created, **Then** it gets its own new sheet.
3. **Given** Tuesday failed to post, **When** Thursday is due, **Then** Thursday waits and the officers' page says why.

---

### User Story 3 - Post the weekly raids automatically (Priority: P2)

An officer saves a weekly raid once: its day, time, raids, channel and when signups open.
From then on the tool posts it every week.

**Why this priority**: This is the end goal, but it is only safe once creating a night works reliably.

**Independent Test**: Schedule a raid in a private test channel, leave it alone, and check that exactly one event appears after the chosen time.

**Acceptance Scenarios**:

1. **Given** a weekly raid whose signups are due to open, **When** that time passes, **Then** its event, sheet and page are created without anyone opening the tool.
2. **Given** a raid was already posted for a date, **When** the schedule runs again, **Then** nothing is posted twice.
3. **Given** a holiday, **When** an officer skips that date, **Then** nothing is posted for it and the following week is unaffected.
4. **Given** a paused weekly raid, **When** its time passes, **Then** nothing is posted.
5. **Given** the clocks change, **When** the next raid is posted, **Then** it still starts at 8 PM Eastern.
6. **Given** an officer changes a weekly raid, **When** the next one is posted, **Then** it uses the change, and nights already posted stay as they are.

---

### User Story 4 - Know when something went wrong (Priority: P2)

The officers' page lists what will post next, what was posted, and anything that failed.

**Why this priority**: A silent failure would mean no signups for a raid.

**Independent Test**: Use a wrong channel, let a raid come due and check that officers can see the reason and try again.

**Acceptance Scenarios**:

1. **Given** Raid-Helper is down when a raid is due, **When** it comes back, **Then** the tool posts the raid at the next check.
2. **Given** Raid-Helper gave no clear answer, **When** the tool checks again, **Then** it first looks for the event in Discord's list and links it instead of posting another.
3. **Given** the schedule has not been checked for a day, **When** an officer opens the tool, **Then** they see a warning and anything overdue can be posted from there.

---

### User Story 5 - Move on to a new raid (Priority: P2)

A new raid comes out every 3 to 6 months. It is added to the tool's raid list once, and
officers then choose it like any other raid.

**Why this priority**: Without it, the schedule would go out of date within months.

**Independent Test**: Add a made-up raid to the raid list. Create a night for it and switch the weekly raid to it, with no other change to the tool.

**Acceptance Scenarios**:

1. **Given** a new raid was added to the raid list, **When** an officer creates a night or edits a weekly raid, **Then** it can be chosen.
2. **Given** the main raid changes from Hyjal Summit, **When** an officer picks the new raid for Tuesday and Thursday, **Then** the next signups use it, and nights already posted stay as they are.
3. **Given** Raid-Helper cannot make a sheet for the new raid yet, **When** its night is created, **Then** the signup still posts and the page asks for a sheet link.

### Edge Cases

- Two officers press Create at the same moment, or the schedule runs while an officer posts the same raid.
- The start time has already passed when a late raid comes due. It is marked missed and not posted.
- The Discord channel was deleted, or Raid-Helper lost permission to post there.
- The Raid-Helper key was replaced.
- An event is deleted in Discord after it was posted. The tool does not post it again on its own.
- A sheet needs two different raids, such as Hyjal Summit and Onyxia's Lair. Raid-Helper makes a sheet for one raid, so that sheet is made by hand and pasted.

## Requirements *(mandatory)*

### Functional Requirements

**Creating a night**

- **FR-001**: Officers MUST be able to create a signup event, a reserve sheet and a raid night page in one action.
- **FR-002**: The tool MUST show what will be posted, and where, before an officer creates a night by hand.
- **FR-003**: The event MUST link the reserve sheet and the raid night page.
- **FR-004**: New sheets MUST start with the guild's rules: Horde, 2 reserves per character, and reserves visible to everyone. Officers MUST be able to change the reserve limit and whether raiders sign in with Discord on the sheet.
- **FR-005**: Officers MUST be able to make a night share the sheet of an earlier night.
- **FR-006**: Pasting links by hand MUST keep working, including when automatic creation is not set up.

**Weekly schedule**

- **FR-007**: Officers MUST be able to add, change, pause and remove weekly raids. Each has a day, start time, raids, channel, signup text, sheet choice, and the day and time signups open.
- **FR-008**: The tool MUST post a due raid without anyone opening it, within 2 hours of the chosen time on a normal day.
- **FR-009**: The tool MUST post a weekly raid at most once for each date, whatever fails or runs twice.
- **FR-010**: Officers MUST be able to skip one date, or post it early.
- **FR-011**: Times MUST follow Eastern Time through clock changes.
- **FR-012**: A new weekly raid MUST start paused, and turn on only when an officer says so.

**Setup, access and failures**

- **FR-013**: Officers MUST be able to see upcoming, posted, skipped and failed raids with a plain reason for each failure.
- **FR-014**: The tool MUST retry a failure only when it is certain that no event was made. Otherwise it MUST look for the event first.
- **FR-015**: Only officers MUST be able to create nights or change the schedule. The automatic check MUST NOT be able to do anything except post raids that are due.
- **FR-016**: The Raid-Helper key MUST never be shown, logged, saved with guild data or sent to the page.
- **FR-017**: Public logs MUST NOT contain page links, sheet links, channel names or people's IDs.
- **FR-018**: A sheet's raid-leader token, if the tool ever receives one, MUST be shown only to officers.

**New raids**

- **FR-019**: Adding a raid MUST need only one new entry in the raid list, with its name, size, targets and softres.it name.
- **FR-020**: Officers MUST be able to switch a weekly raid to another raid, and run an old and a new raid in the same week.
- **FR-021**: A raid without automatic sheet support MUST still get its signup and page, with a sheet link pasted later.

### Key Entities

- **Weekly raid**: the recipe for a raid that repeats, with its schedule, channel, raids and sheet choice.
- **Posting**: one weekly raid on one date, and whether it is waiting, posting, posted, unsure, failed, skipped or missed.
- **Discord setup**: the server, default channel, signup template and event leader.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An officer creates a complete raid night in under 1 minute, with no other site open.
- **SC-002**: After setup, a normal raid week needs no manual event or sheet work.
- **SC-003**: Over four weeks, every scheduled raid posts within 2 hours of its time.
- **SC-004**: No raid is ever posted twice.
- **SC-005**: The feature adds no monthly cost.

## Assumptions

- One Raid-Helper event covers one night. Both 20-player raids share it, as they do today.
- Tuesday and Thursday each get their own event and share one sheet.
- Onyxia's Lair and the 10-player raids have their own events and sheets. Four 10-player raids on the same night share one event.
- Signing in with Discord on the sheet is optional, so pugs are not blocked.
- Creating an event does not need Raid-Helper Premium. The first test confirms this.
- Changing or cancelling a posted event is done in Raid-Helper, as today.
- Posting finished rosters to Discord is a separate feature in [the roadmap](../../docs/roadmap.md).

## Changes made while building

- Tuesday and Thursday nights of one raid in the same raid week share one sheet by default. Any other day gets a new sheet, unless an officer picks another in the Create form.
- A weekly raid has one kind of raid and a number of raids. They are always named Raid 1, Raid 2 and so on, so Thursday continues Tuesday without anyone matching names.
- A night an officer already made for the same raid and day counts as posted.

## Answers from Shep (2026-12-27)

1. Tuesday's and Thursday's signups both open on the Friday before, at 6 PM Eastern.
2. Only the main raid on Tuesday and Thursday repeats every week. Onyxia's Lair and the 10-player raids use the button.
3. Raiders do not have to sign in with Discord on softres.it.
4. New signups do not ping a role.
5. A new raid comes out every 3 to 6 months, and the tool must keep up.
6. Each night gets its own thread in a Discord forum, titled like "Hyjal Summit, Tue Dec 29".
