# Feature Specification: Soft Reserves Table

**Feature Branch**: `012-reserves-table`

**Created**: 2026-12-28

**Status**: Approved by Shep on 2026-12-28

**Input**: An officer's idea, passed on by Shep: "if we can link it to the SR sheet and I can see the soft res split by roster in real time that would be dope. If the table is sortable by item name (search item, see who is SR on it) or # of reserves (click title header, sort items by # of reserves) would be sweet". The officer suggested getting the planner working first. Shep chose to build it right away, because the planner is still a beta.

## What exists today

The planner already reads each night's softres.it sheet. The raid page shows reserves by person, and each raid's card lists the items that more than one of its people want. Nothing shows every item at once, and nothing can be searched by item or sorted.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See reserves by item and raid (Priority: P1)

Someone opens a raid night and sees one table with a row for each reserved item: how many people reserved it, and who they are in each raid.

**Independent Test**: Open a night with two raids and a softres.it sheet, and compare one item's names with the sheet and the rosters.

**Acceptance Scenarios**:

1. **Given** a night with two raids, **When** someone looks at the table, **Then** each item shows its total, and the number and names of the people who reserved it in Raid 1, in Raid 2 and not in a raid.
2. **Given** an officer moves someone to the other raid, **When** the change is still unsaved, **Then** the table on the officer's screen already shows the move.
3. **Given** the raids are not split yet, **When** someone looks at the table, **Then** it shows one list of names for each item.
4. **Given** a character who reserved but did not sign up, **When** someone looks at the table, **Then** the character is listed under "Not in a raid".

---

### User Story 2 - Search and sort (Priority: P1)

An officer types part of an item's name to see who reserved it, or selects a column title to sort.

**Independent Test**: Type "moon" and see only items with that in their name. Select **Reserves** twice and see the order turn around.

**Acceptance Scenarios**:

1. **Given** the table, **When** it opens, **Then** the item with the most reserves is first.
2. **Given** the table, **When** someone selects **Item**, **Then** items are in alphabetical order. Selecting it again turns the order around.
3. **Given** the table, **When** someone selects a raid's title, **Then** items are ordered by the number of reserves in that raid.
4. **Given** a search that matches nothing, **When** it is typed, **Then** the table says that nobody reserved such an item.

---

### User Story 3 - Keep it current (Priority: P2)

Someone reserves or changes an item on softres.it. An open raid page shows it without a reload.

**Independent Test**: Change a reserve on a test sheet with the raid page open and time how long it takes to appear.

**Acceptance Scenarios**:

1. **Given** an open raid page on screen, **When** a reserve changes on softres.it, **Then** the table shows it within about a minute, and at most two.
2. **Given** a page in a hidden browser tab, **When** someone comes back to it, **Then** it reads softres.it again right away, unless that happened within the last minute.
3. **Given** softres.it does not answer, **When** someone looks at the table, **Then** it shows the last reserves read and how old they are.

### Edge Cases

- One person reserved the same item twice: they count once for that item.
- Someone is not coming: they are not counted, even while they still hold a spot. The list of items wanted by more than one person on each raid's card follows the same rule, so the two never disagree.
- Someone signed up as Bench in Raid-Helper: they are listed under "Not in a raid".
- Someone raids in both raids of a night, such as Hyjal Summit and then Onyxia's Lair: their name shows in each raid that uses the sheet, and they count once in the total.
- Raids on one night use different sheets: an item only counts in the raids that use its sheet.
- Two items have the same name but different item numbers: they stay separate rows, each with its boss.
- The night has no sheet, or nobody has reserved yet: the table says so in one line.
- The night is finished: the table shows the reserves saved with it and no longer updates.

## Requirements *(mandatory)*

- **FR-001**: The raid page MUST show one table with every reserved item, its boss, its number of reserves, and the number and names of the people who reserved it in each raid and outside the raids.
- **FR-002**: The table MUST follow the rosters on screen, saved or not.
- **FR-003**: People MUST be able to search it by part of an item's name.
- **FR-004**: People MUST be able to sort it by item name, by total reserves and by reserves in one raid, in both directions. It starts with the most reserved item.
- **FR-005**: It MUST show the 10 first items and a button for the rest. A search always shows every match.
- **FR-006**: While a raid page is on screen, it MUST read softres.it about once a minute, and again when someone comes back to it. All visitors of one night together MUST NOT cause more than about one read a minute.
- **FR-007**: It MUST show when softres.it was last read successfully.
- **FR-008**: Anyone with the raid page can see the table, as they can already see everyone's reserves there.
- **FR-009**: It MUST be usable on a phone without scrolling sideways.

## Success Criteria *(mandatory)*

- **SC-001**: An officer finds who reserved a named item, and in which raid, in under 10 seconds.
- **SC-002**: A change on softres.it shows on an open page within two minutes.
- **SC-003**: The feature adds no paid service, and the planner's monthly cost stays at $0 on the bill.

## Assumptions

- "Real time" means about a minute. softres.it offers no documented way to be told about changes, so the planner has to ask. Asking more often for every open night would be impolite to a free site.
- The lists on the raid cards and under "Signups and reserves" stay. They answer other questions: what clashes inside this raid, and what one person reserved.
- Reserves are still changed only on softres.it.
