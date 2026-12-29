# Feature Specification: Record Loot Only

**Feature Branch**: `021-loot-only`

**Created**: 2026-12-29

**Status**: Approved by Shep on 2026-12-29. Built.

**Input**: Shep: "What's a good way to record loot from a onyxia or something that may not have invites or SRs". Offered a **Record loot only** button that asks for the raid and the date, then goes straight to the paste box: "Ya let's do that".

## What is wrong today

Loot is always part of a raid night. For a raid nobody planned, an officer has to plan an empty night first, and that empty night then gets in the way:

- It shows with the raid nights, and as **Not finished yet** until someone locks and finishes it.
- Once finished, it is a column in **Attendance** in which nobody raided. It also counts as a raid week when the planner looks for regulars who haven't signed up.
- It gets its own empty tab in the Google Sheet.
- It stops the weekly signup for the same raid on that day.
- Nobody is signed up on it, so a guild member who has not won anything before is saved as a pug.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Record loot from a raid nobody planned (Priority: P1)

An officer opens **Loot**, selects **Record loot only**, picks the raid and the date, and pastes the text from `/gl export`.

**Independent Test**: With no raid nights at all, record three Onyxia items from a pasted export. They show on **Loot** under Onyxia's Lair and that date.

**Acceptance Scenarios**:

1. **Given** the **Loot** page, **When** an officer selects **Record loot only**, **Then** a short form asks for the raid and the date. The date starts as today, and a later one is refused.
2. **Given** the form, **When** they continue, **Then** a short page opens with the paste box ready and **Add an item by hand** below it. It has no rosters, signups or reserves.
3. **Given** an export with loot from other days, **When** they check it, **Then** only that day's loot is selected, by the same rules as on a raid night. The time of day doesn't matter.
4. **Given** a winner the planner has seen on any night, **When** the export is checked, **Then** the loot is saved for that person. For an unknown name, the officer can pick anyone the planner knows or leave them as a pug.
5. **Given** a Hyjal night on the same day, **When** either one's loot is pasted, **Then** the planner tells the two apart by who was on the roster and by the item, and leaves an item unselected when it isn't sure.
6. **Given** saved loot, **When** anyone opens **Loot**, **Then** it is listed like any other, and it is on the **Loot** tab of the Google Sheet.

---

### User Story 2 - Correct it later (Priority: P2)

**Acceptance Scenarios**:

1. **Given** saved loot, **When** an officer selects its heading on **Loot**, **Then** the short page opens, where they can change, add or remove items, or delete the whole record.
2. **Given** a record for a raid and a date, **When** an officer enters the same raid and date again, **Then** that record opens instead of a second one.
3. **Given** a planned night with that raid on that date, **When** an officer enters them, **Then** the form links to that night, so its loot goes there. They can still record it apart, such as for a pug run on the same day.

### Edge Cases

- An officer leaves before saving anything: nothing shows on **Loot**, and entering the same raid and date opens it again.
- Loot from after midnight: the export dates it the day after, so it is listed but not selected, as on a raid night.
- A raid the planner doesn't have, such as a new one: it is added to the list of raids first, as for planning a night.
- Raiders see the loot on **Loot**, without the button and without a link to the short page.

## Requirements *(mandatory)*

- **FR-001**: Loot recorded this way MUST NOT add a raid night to the home page, **Raid nights**, **Consumes** or **Attendance**, change who counts as a regular, hold back a weekly signup or add a tab to the Google Sheet.
- **FR-002**: Only officers may record, change or delete it, and each change is in the activity log.
- **FR-003**: Reading an export, checking it and saving awards MUST use the code raid nights use.
- **FR-004**: Raiders MUST NOT see any change except the loot itself.

## Success Criteria *(mandatory)*

- **SC-001**: From **Loot**, the paste box is one short form away.
- **SC-002**: The feature adds no cost.

## Not included

- Who was in the raid. Loot alone doesn't show who came, so it doesn't count for attendance.
- Turning empty nights that officers already planned into loot-only records. They can be deleted and recorded again.
