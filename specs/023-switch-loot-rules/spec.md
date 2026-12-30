# Feature Specification: Switch Loot Rules After Posting

**Feature Branch**: `claude/project-thread-jma68v`

**Created**: 2026-12-30

**Status**: Approved by Shep on 2026-12-30. Built

**Input**: Shep: "I also want the ability to swap loot between SR and MS>OS after posting"

**How it was read**: the loot rule of a whole raid night whose signup is already in Discord, in both directions. Changing how one item was won is already possible under **Loot**, with **Roll**.

## What is wrong today

- The planner has no loot rule. A night either has a softres.it sheet or it doesn't.
- An officer can take the sheet's link out under **More > Change raids, links and role numbers**. The signup in Discord still tells people to reserve, and the link is lost if they want to go back.
- A night posted with **No sheet** says nothing about loot, and can't get a new sheet from the planner later.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - From soft reserves to MS > OS (Priority: P1)

An officer opens **More > Switch to MS > OS**, sees what will change, and confirms.

**Acceptance Scenarios**:

1. **Given** a posted night with a sheet, **When** an officer switches it, **Then** the signup in Discord says "Loot: MS > OS" where it said "Reserve your loot", and nothing else in it changes. Everyone who signed up stays signed up.
2. **Given** the switch is done, **When** a raider opens the raid page, **Then** it says "Loot: MS > OS" where the softres.it link was, and shows no reserves for that night.
3. **Given** the rosters are already in Discord, **When** the rule changes, **Then** that post is updated too: no reserve link, and no X beside people without reserves.
4. **Given** Tuesday and Thursday share a sheet, **When** Thursday is switched, **Then** Tuesday and the sheet itself stay as they are.
5. **Given** the officer copies the night for the addon again, **When** an item drops, **Then** everyone may roll, 100 for main spec and 99 for off-spec.

---

### User Story 2 - From MS > OS to soft reserves (Priority: P1)

An officer opens **More > Switch to soft reserves** and confirms the sheet.

**Acceptance Scenarios**:

1. **Given** the night had a sheet before, **When** an officer switches back, **Then** that sheet is used again, with every reserve still on it.
2. **Given** the night never had a sheet, **When** an officer switches, **Then** they can make a new one, use the sheet of another night of the same raid that week, or paste a link.
3. **Given** the switch is done, **When** a raider reads the signup in Discord, **Then** it links the sheet.
4. **Given** Raid-Helper can't add a sheet to that signup, **When** an officer asks for a new one, **Then** nothing changes and the form asks for a link instead.

### Edge Cases

- Raid-Helper doesn't answer after the rule was saved. The planner keeps the new rule, tells officers that Discord still shows the old one, and offers **Try again**.
- An officer rewrote the signup's text in Discord. Only the loot line changes. If there is none, it is added.
- The signup wasn't posted by the planner. Its text is left alone, and the officer is told to change it by hand.
- Two officers switch at once. The second one sees the new state first.
- A finished night has to be reopened first.
- Loot pasted from Gargul may still name the sheet that was set aside. It is accepted.
- A night with two kinds of raid, such as Hyjal and Onyxia, switches as a whole and gets both sheets back. A new sheet covers one kind of raid, so the other needs a link.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST be able to switch a planned night between soft reserves and MS > OS until it is finished, also with locked rosters.
- **FR-002**: The planner MUST show what will change in Discord before an officer confirms.
- **FR-003**: Switching MUST NOT delete a sheet, a reserve, a signup or a roster.
- **FR-004**: The signup's text MUST change only in its loot line.
- **FR-005**: One night MUST never get two new sheets, also when a try is repeated.
- **FR-006**: The switch MUST be in the activity log and on the night's Google Sheet tab.
- **FR-007**: When a night is created, **No sheet** MUST be called **No sheet, MS > OS**, and its signup MUST say so.
- **FR-008**: Nights saved before this MUST stay as they are.

## Success Criteria *(mandatory)*

- **SC-001**: An officer switches a posted night in under 30 seconds without opening Discord or softres.it.
- **SC-002**: After a switch, the signup, the roster post and the raid page all name the same rule.

## Not included

- Pinging people about the change. An officer writes that in the thread.
- A different rule for each raid of one night, or for single items.
- Weekly raids that always use MS > OS.
