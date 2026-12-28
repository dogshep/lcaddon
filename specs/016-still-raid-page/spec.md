# Feature Specification: A Raid Page That Stays Still

**Feature Branch**: `016-still-raid-page`

**Created**: 2026-12-28

**Status**: Waiting for Shep's approval. Merging this plan approves it.

**Input**: Shep, after using the first part of [014](../014-raid-page-layout/spec.md): "Feels weird having the buttons move around all the time" and "The overall goal will be a single page that doesn't move around a lot". On 2026-12-28 Shep chose "Side by side" after seeing [a mockup](https://claude.ai/artifact/KJLMm2CkcvZy3JHcHJ82LQ).

## What moves today

- The page is longer than the screen, so choosing a list jumps to it and hides the rosters.
- Notices, the bar for unsaved changes, the result of a split and every form open above the rosters and push them down.
- The bar for a selected person covers the bottom of the screen, and is several lines high on a phone.
- A list of who could tank or heal makes one raid's card longer than the other.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Work on a page that doesn't move (Priority: P1)

An officer plans a raid on a computer. The rosters stay on the left and one list shows on the right. The title, the buttons and the list tabs are always in the same place.

**Independent Test**: Note where the title, the tabs and Raid 1 are. Move someone, save, change lists, open a tool and close it. None of them has moved.

**Acceptance Scenarios**:

1. **Given** a computer, **When** someone opens a night, **Then** the rosters are on the left and Reserves is on the right. A finished night shows Loot there.
2. **Given** a list or the rosters are longer than the screen, **When** someone scrolls, **Then** only that side moves.
3. **Given** an officer moves someone, **When** the rosters change, **Then** Reserves on the right follows at once.
4. **Given** someone scrolled down a list, **When** they look at another list and come back, **Then** the list is where they left it.
5. **Given** unsaved boss jobs or a half-filled form, **When** the officer looks at another list and comes back, **Then** nothing they entered is lost.

---

### User Story 2 - See messages in one place (Priority: P1)

One line under the title says what matters now. It is always there and always the same height.

**Independent Test**: Select a person, cancel, move them, save, and lock. The line changes each time, and nothing below it moves.

**Acceptance Scenarios**:

1. **Given** several things to say, **When** an officer looks at the line, **Then** it shows the first that applies:

   | What is going on | What the line says | Buttons on it |
   | --- | --- | --- |
   | Something failed | What failed and what to do | Close |
   | Another officer saved first | That the rosters differ | Use theirs, Replace |
   | A person is selected | Who, and to choose a spot, or that the rosters are locked | Take out or Unlock, Details, Cancel |
   | Unsaved changes | That only this officer sees them | Discard, Save rosters |
   | Something changed or needs attention | The most important one | Show all, with how many |
   | Nothing | How old the data is | Refresh |

2. **Given** a notice such as a cancelled signup, **When** the line is busy with something else, **Then** a count of notices stays on it.
3. **Given** a raider, **When** they open the page, **Then** the line shows notices for them, or how old the data is.

---

### User Story 3 - Open a tool without losing your place (Priority: P1)

Everything that opens does so on the right, where the lists are. Close brings the list back.

**Acceptance Scenarios**:

1. **Given** any tool under **More**, posting, copying, finishing a night or the last rosters, **When** an officer opens it, **Then** it shows on the right and the rosters stay.
2. **Given** a selected person, **When** the officer selects **Details**, **Then** their note, class and spec, backup roles and the other choices of today open on the right.
3. **Given** a raid is short of a tank or healer, **When** the officer selects **Who could tank?** or **Who could heal?** in that raid's sentence, **Then** the list opens on the right.
4. **Given** the officer splits again, **When** the new rosters show, **Then** moved people are marked in the rosters, and what changed is listed on the right.

---

### User Story 4 - Use it on a phone (Priority: P1)

A phone has no room for two sides, so Rosters is the first tab, before Reserves, Signups, Boss jobs and Loot.

**Acceptance Scenarios**:

1. **Given** a phone, **When** someone opens a night with rosters, **Then** the Rosters tab shows. Without rosters, the usual list shows.
2. **Given** a phone, **When** an officer selects someone under Signups, **Then** the Rosters tab opens with that person selected.
3. **Given** a phone held sideways, large text or an open keyboard that leaves little room, **When** someone uses the page, **Then** the whole page scrolls as it does today, so nothing is cut off.

---

### User Story 5 - Raiders see themselves first, and one search (Priority: P2)

This replaces stories 4 and 5 of [014](../014-raid-page-layout/spec.md), which are not built yet.

**Acceptance Scenarios**:

1. **Given** a raider who typed their name once on this device, **When** they open a night, **Then** the line under the title says their raid, group and start time. **Your raid** on it opens their reserves, how many in their raid want each, and their boss jobs.
2. **Given** that name has not signed up, **When** the page opens, **Then** the line says so and links to the signup.
3. **Given** a shared device, **When** someone selects **Not you?**, **Then** the name is forgotten.
4. **Given** part of a person's or an item's name in the one search box, **When** it is typed, **Then** the person is marked in the rosters, and Reserves and Signups show only what fits.

### Edge Cases

- Four 10-player raids or a 40-player raid: the left side scrolls, and the right side stays.
- A tablet or a narrow window: tabs, as on a phone, but with raids next to each other when they fit.
- A long title: it is cut to one line, and the whole title shows when selected or pointed at.
- The logo and **Help** join the title line on this page, which leaves more room. Other pages keep the big logo.
- Printing: rosters and the open list print in full.

## Requirements *(mandatory)*

- **FR-001**: The title, the buttons, the line under them and the tabs MUST NOT move when someone scrolls, changes lists, selects a person or saves.
- **FR-002**: Nothing that opens may push the rosters down or cover them on a computer.
- **FR-003**: Nothing officers or raiders can do today may be removed.
- **FR-004**: Every warning of today MUST show on the line, or be counted there.
- **FR-005**: Changing lists, tabs or raids MUST NOT lose anything typed or changed.
- **FR-006**: The page MUST work with a keyboard and a screen reader, which hears each change of the line. Buttons stay at least 44 pixels high on a touch screen.
- **FR-007**: The remembered name MUST stay in the person's own browser.
- **FR-008**: The rules of [014](../014-raid-page-layout/spec.md) for the yellow button, **More** and new features stay.

## Success Criteria *(mandatory)*

- **SC-001**: A browser test finds the title, tabs and Raid 1 in the same place after each action in story 1.
- **SC-002**: With 28 made-up signups on a 1400 by 900 screen, both raids and the open list's first items show without scrolling.
- **SC-003**: The feature adds no cost and stores nothing new on the server.

## Assumptions

- "Side by side" is for computers. The mockup showed Shep that a phone uses tabs.
- On a phone, rosters are one press away while someone reads a list. That needs a change to the constitution, which is in the plan.
