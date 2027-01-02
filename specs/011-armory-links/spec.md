# Feature Specification: Armory Links

**Feature Branch**: `011-armory-links`

**Created**: 2026-12-28

**Status**: Approved by Shep on 2026-12-28

**Input**: User description: "Looking to add the following: ability to click someone's name and it automatically open their armory via forever's wow armory"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open someone's armory (Priority: P1)

Anyone looking at a raid night clicks a person's name, and Blizzard's WoW Forever armory opens on that character in a new tab.

**Independent Test**: Open a night without an officer link, click the name of someone whose full in-game name is known and land on their armory page.

**Acceptance Scenarios**:

1. **Given** a person whose first and last in-game name is known, **When** a raider clicks their name in a raid, under "Not in a raid" or under "Signups and reserves", **Then** their armory page opens in a new tab.
2. **Given** a person of whom only one name is known, **When** someone clicks it, **Then** the armory's search opens with that name filled in, because a character's page needs both names.
3. **Given** someone who reserved but did not sign up, **When** someone clicks their character's name, **Then** the same happens.
4. **Given** recorded loot, on the night or on the Loot page, **When** someone clicks the winner's name, **Then** that character's armory opens.

---

### User Story 2 - Open it while planning (Priority: P1)

An officer checks someone's gear while making the rosters, without changing how people are selected and moved.

**Independent Test**: On an open night, open a person's armory from the icon by their name, then select, move and drag the same person as before.

**Acceptance Scenarios**:

1. **Given** a night where an officer can select people, **When** they click the armory icon by a name, **Then** the armory opens and nobody is selected or moved.
2. **Given** that night, **When** they click or drag the person, **Then** it works as it does today.
3. **Given** a phone, **When** an officer taps the icon, **Then** it is large enough not to hit the person instead.

### Edge Cases

- The Discord name differs from the character: the link uses the in-game name an officer saved, then the character from softres.it, and only then the signup name.
- Only the signup name is known: the search may find nobody. Once the full name is saved under **Copy for addon**, the link goes straight to the character.
- A name with an accent, such as ö, keeps it in the link.
- A saved name with a typo: Blizzard shows "500: Internal Server Error". The guides explain that this usually means a wrong name.
- Characters below level 10 are not on the armory.
- The armory is down: only the opened tab is affected.

## Requirements *(mandatory)*

- **FR-001**: Names in the raids, "Not in a raid", "Signups and reserves", "Reserved but not signed up", the "Soft reserves" table and recorded loot MUST link to the armory.
- **FR-002**: With a first and last name the link MUST open the character's page. With one name it MUST open the armory's search for it.
- **FR-003**: The name MUST be chosen in this order: the in-game name an officer saved, the character on softres.it, the signup name. Added 2027-01-01: before the signup name, the one character of the same class that the person won loot with or reserved on earlier.
- **FR-004**: Links MUST open in a new tab, so unsaved rosters stay on screen.
- **FR-005**: Where selecting a person already does something, a separate icon by the name MUST open the armory, and selecting, moving and dragging MUST work as before.
- **FR-006**: In-game names officers saved MUST be sent to everyone who can open the night, for people on that night only. Today only officers receive them.
- **FR-007**: The tool MUST NOT read or store anything from the armory.

## Success Criteria *(mandatory)*

- **SC-001**: Anyone gets from a person's name to their gear in one click when their full name is known.
- **SC-002**: The existing browser tests for selecting, moving and dragging people pass unchanged.

## Assumptions

- Everyone plays in the Americas & Oceania region, so the region is fixed.
- In-game names are not private. The game, softres.it and the planner's own loot list already show them.
- Names in Discord posts, the Google Sheet and the addon are not covered.
- Claude chose the icon for officers, not Shep. The other option is that the name opens the armory for officers too, and the rest of the row selects the person. It is easy to change later.
