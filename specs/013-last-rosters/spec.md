# Feature Specification: Last Rosters

**Feature Branch**: `013-last-rosters`

**Created**: 2026-12-28

**Status**: Approved by Shep on 2026-12-28

**Input**: Shep: "adding a feature to look at last week's roster. If I start a roster for Tuesday I should be able to see the roster for last Tues/Thurs easily for comparison", and that it would be nice to have it as the image generated for Discord.

## What exists today

Every night keeps its saved rosters, and officers can open an old night from **All raid nights**. Comparing means switching between browser tabs. The planner already draws saved rosters as a picture for Discord.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the last rosters beside the new ones (Priority: P1)

An officer plans Tuesday. They select **Last rosters**, and the pictures of last Tuesday's and last Thursday's rosters open right above tonight's raids.

**Independent Test**: Save rosters on two nights, plan a third a week later and open **Last rosters**. Both pictures match the rosters saved on those nights.

**Acceptance Scenarios**:

1. **Given** saved rosters from last Tuesday and Thursday, **When** an officer opens **Last rosters** on this Tuesday's night, **Then** both pictures show, oldest first, each with its date and a link to that night.
2. **Given** a Thursday night, **When** an officer opens it, **Then** it shows last week's Thursday and this week's Tuesday.
3. **Given** the pictures are open, **When** the officer splits or moves people, **Then** the pictures stay until the officer hides them.
4. **Given** nobody is split yet, **When** an officer opens it, **Then** it works the same.

---

### User Story 2 - See who is missing and who is new (Priority: P2)

Under the pictures, two lines name who was on those rosters but isn't coming now, and who is coming now but was on neither.

**Independent Test**: Cancel one signup and add a new person, then compare the two lines.

**Acceptance Scenarios**:

1. **Given** someone on either roster who has not signed up tonight, or has cancelled, **When** the pictures are open, **Then** they are listed under "On those rosters, not coming now".
2. **Given** someone coming tonight who was on neither roster, **When** the pictures are open, **Then** they are listed under "New since then".
3. **Given** a line would be empty, **When** the pictures are open, **Then** it is left out.

### Edge Cases

- A raid week was skipped, or a night was never planned here: the two newest earlier nights show, whatever their dates.
- Only one earlier night has saved rosters: one picture shows. With none, there is no button.
- 10-player nights and Onyxia's Lair: a night is only compared with nights that have a raid of the same size, so a Sunday 10-player raid never pushes out last Thursday.
- A new 20-player raid comes out: it is compared with the old one, because the people are the same.
- Someone signed up by hand under another name: they count as another person.
- One picture can't be drawn: the page says so in its place, and everything else works.

## Requirements *(mandatory)*

- **FR-001**: On a night that isn't finished, officers MUST be able to open the saved rosters of the two newest earlier nights that share a raid size with it.
- **FR-002**: They MUST look like the Discord picture. The red X for missing reserves and the "Open for pugs" line are left out, because they are about that night's preparations.
- **FR-003**: On a computer the two pictures MUST be side by side, above tonight's raids. On a phone they are stacked, without scrolling sideways.
- **FR-004**: The page MUST name who is not coming now and who is new.
- **FR-005**: Pictures MUST have the rosters in words for screen readers.
- **FR-006**: Only officers see the button and what it opens.
- **FR-007**: It only shows. It MUST NOT change tonight's rosters or an old night.

## Success Criteria *(mandatory)*

- **SC-001**: From tonight's page, an officer sees both earlier rosters with one press.
- **SC-002**: The feature adds no paid service.

## Assumptions

- "Rosters" means what officers last saved for that night, not who turned up.
- Copying last week's rosters into tonight is not part of this.
