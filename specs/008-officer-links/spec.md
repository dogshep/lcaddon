# Feature Specification: Officer Links and Activity Log

**Feature Branch**: `008-officer-links`

**Created**: 2026-12-27

**Status**: Approved by Shep on 2026-12-27

**Input**: User description: "They don't change often but it would be nice to see audits so each officer has their own link or login or something. Discord integration is a larger leap."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get my own officer link (Priority: P1)

An officer who already uses the shared link opens the tool, types their name once and has
their own link. Nothing else about how they work changes.

**Why this priority**: The activity log is only useful once each officer can be told apart.

**Independent Test**: Open the shared link, enter a name and check that the officer list shows it. Open the new link in another browser and check that it works there.

**Acceptance Scenarios**:

1. **Given** an officer using the shared link, **When** they open the front page, **Then** it asks for their name, and they can put it off and keep working.
2. **Given** they enter a name, **When** they save it, **Then** this browser switches to their own link at once.
3. **Given** an officer with their own link, **When** they want it on their phone, **Then** they can copy it from Settings on a device that already has it.
4. **Given** a new officer, **When** another officer adds their name in Settings, **Then** the tool shows a link to send them privately.

---

### User Story 2 - See who changed what (Priority: P1)

An officer opens Activity and reads, newest first, who did what and when.

**Why this priority**: This is what Shep asked for.

**Independent Test**: Make changes as two officers and check that each is listed under the right name.

**Acceptance Scenarios**:

1. **Given** Dana saves a roster after moving Moro, **When** another officer opens Activity, **Then** it says Dana moved Moro from Raid 1 to Raid 2, with the time and a link to the night.
2. **Given** a weekly raid posts by itself, **When** an officer opens Activity, **Then** the entry says "Weekly schedule" and not an officer's name.
3. **Given** many entries, **When** an officer picks a person or a raid night, **Then** only those entries are listed.
4. **Given** a raider without an officer link, **When** they open Activity, **Then** they see nothing from it.
5. **Given** someone still uses the shared link, **When** they change something, **Then** the entry says "Shared link".

---

### User Story 3 - Remove one officer (Priority: P1)

An officer leaves, or a link gets out. Another officer removes or replaces that one link,
and everyone else carries on.

**Why this priority**: Today one leaked link means a new link for everyone.

**Independent Test**: Remove one of two officers and check that only the removed link stops working.

**Acceptance Scenarios**:

1. **Given** two officers, **When** one is removed, **Then** their link stops working at once and the other's still works.
2. **Given** a lost or leaked link, **When** an officer replaces it, **Then** the old one stops working and a new one is shown to send on.
3. **Given** a removed officer, **When** someone reads Activity, **Then** their past entries still show their name.
4. **Given** only one officer is left, **When** they try to remove themselves, **Then** the tool refuses and says why.

---

### User Story 4 - Turn off the shared link (Priority: P2)

Once every officer has their own link, one of them turns off the shared link for good.

**Why this priority**: Until then, anyone holding the shared link still gets in without a name.

**Independent Test**: Turn the shared link off and check that it no longer works while the personal ones do.

**Acceptance Scenarios**:

1. **Given** this feature has just gone live, **When** nobody does anything, **Then** the shared link works as before.
2. **Given** an officer is about to turn it off, **When** the tool asks them to confirm, **Then** it lists who has their own link and when each last used it.
3. **Given** someone using the shared link, **When** they try to turn it off, **Then** the tool asks them to get their own link first.
4. **Given** it is off, **When** someone opens the tool with it, **Then** they are told to ask an officer for their own link.

### Edge Cases

- Two officers choose the same name. The second is asked to pick another.
- Every officer loses their link. A new key saved in Azure lets Shep back in.
- An officer clears their browser. Another officer replaces their link.
- The activity entry cannot be saved. The change itself still counts, so raid night is not blocked.
- A raid night is deleted. Its entries stay, with its title.
- One save moves 30 people. The entry names the first 20 and counts the rest.

## Requirements *(mandatory)*

### Functional Requirements

**Links**

- **FR-001**: Each officer MUST be able to have their own link, tied to a name they type.
- **FR-002**: Any officer MUST be able to add, replace and remove officer links. Each of these MUST be in the activity log.
- **FR-003**: Removing or replacing one link MUST NOT affect any other officer.
- **FR-004**: The shared link MUST keep working until an officer turns it off.
- **FR-005**: At least one officer link MUST always remain once the shared link is off.
- **FR-006**: The tool MUST store links only in a form that cannot be turned back into the link.
- **FR-007**: The officer list MUST show when each link was last used, to the day.
- **FR-008**: Shep MUST have a way back in through Azure if every link is lost.

**Activity log**

- **FR-009**: The tool MUST record every change officers make: raid nights, rosters, signups added or corrected, name matches, pasted sheets, settings, weekly raids and officer links.
- **FR-010**: Each entry MUST show who, when, what changed and which raid night. Roster entries MUST name who moved, from where and to where.
- **FR-011**: Automatic posts MUST be recorded as the weekly schedule.
- **FR-012**: Officers MUST be able to narrow the log to one person or one raid night.
- **FR-013**: Only officers MUST be able to read the log, and nobody can edit it in the tool.
- **FR-014**: Entries MUST NOT contain links' keys, Discord IDs or the text of pasted exports.
- **FR-015**: Entries older than 12 months MUST be deleted.

### Key Entities

- **Officer**: a name, their link in one-way form, when it was made and the day it was last used.
- **Activity entry**: who, when, one plain sentence about the change, and the raid night if there is one.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An officer gets their own link in under 30 seconds, without help.
- **SC-002**: No officer loses access when this goes live.
- **SC-003**: Once the shared link is off, every change in the log names a person or the weekly schedule.
- **SC-004**: Removing an officer takes under 1 minute and nobody else has to do anything.
- **SC-005**: The feature adds no noticeable monthly cost.

## Assumptions

- All officers have the same rights, as today.
- The log shows what each link did. It cannot prove who was holding it, so links must not be passed around. Discord login (006) would close that gap.
- Viewing pages is not recorded, only changes.
- The log starts when this goes live. Earlier changes have no names to show.
- The log is for reading. Undoing a change from it is not included.
