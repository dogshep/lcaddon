# Feature Specification: Anchors

**Feature Branch**: `014-anchors`

**Created**: 2026-12-28

**Status**: Draft, waiting for Shep's approval

**Input**: Shep: "a way to have autosplit give weights to better players without making it obvious that a single player is worse than another". Shep liked the idea of anchors: officers mark only the people who help carry a raid, and splits spread them evenly.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Name the anchors (Priority: P1)

An officer opens **Spread anchors across raids** under **Officer tools** and adds the people who help carry a raid, such as shot callers and steady healers. The planner remembers them for every later night.

**Independent Test**: Add a person, plan another night with the same person and find them still on the list.

**Acceptance Scenarios**:

1. **Given** a night with signups, **When** an officer picks a person and selects **Add anchor**, **Then** the person is on the list, on this night and later ones.
2. **Given** an anchor, **When** an officer selects **Remove**, **Then** they are off the list.
3. **Given** the closed list, **When** an officer plans the night, **Then** nothing on the page shows who is or isn't an anchor.

---

### User Story 2 - Spread them (Priority: P1)

An officer selects **Split into raids**. Each raid gets about the same number of anchors.

**Independent Test**: Mark four people of mixed roles on a night with two raids, split, and find two in each raid.

**Acceptance Scenarios**:

1. **Given** two raids and eight anchors who are free to go in either, **When** the night is split, **Then** each raid gets four, unless that would cost tank or healer numbers, a needed buff or an even mix of roles.
2. **Given** two anchors who heal, **When** the night is split, **Then** each raid gets one of them, under the same condition.
3. **Given** more signups than spots, **When** the night is split, **Then** anchors get no advantage in who plays.
4. **Given** no anchors, **When** the night is split, **Then** the result is the same as before this feature.

---

### User Story 3 - Keep it quiet (Priority: P1)

Nobody without an officer link can see or receive the list, or learn that a split used it.

**Independent Test**: Mark an anchor, then compare everything a raider receives with and without the mark. Only the rosters may differ.

**Acceptance Scenarios**:

1. **Given** an anchor, **When** someone without an officer link opens the raid page, the home page or the loot page, **Then** the data their browser receives has no trace of anchors.
2. **Given** an anchor, **When** the night reaches the Google Sheet, Discord or the addon text, **Then** none of them mentions anchors.
3. **Given** an officer adds or removes an anchor, **When** officers read the activity log, **Then** it says that the anchors changed, without a name.

### Edge Cases

- On Thursday, people stay in their Tuesday raid. Only the others are spread, taking the anchors already in each raid into account. The same goes for pinned people.
- Raids at different times, such as the 10-player raids, are split one after another as today, so anchors are not spread between them.
- A night with one raid has nothing to spread.
- An anchor who comes on an alt doesn't count that night, because their strength may be in their main.
- An officer switched an anchor's role for the night: they count in the role they play.
- An anchor cancels: they no longer count in the next split.
- Everyone is an anchor: they only even out by role, so marking everyone does almost nothing.
- Two officers change the list at once: both changes are kept.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST be able to add and remove anchors in a list under **Officer tools** that is closed when the page opens. It shows only people on this night who are marked.
- **FR-002**: Anchors MUST be remembered for the whole guild, across nights.
- **FR-003**: Splits MUST spread anchors between raids that start together: the total, and separately tanks, healers and damage, each within one of each other where possible.
- **FR-004**: This MUST come after weekly saves, pins, tank and healer numbers, needed buffs, equal pug spots and an even mix of roles, and before spreading loot and keeping friends together.
- **FR-005**: Anchors MUST NOT affect who gets a spot, or anyone's group within a raid.
- **FR-006**: The list MUST only be sent to officers. It MUST NOT appear in the Google Sheet, Discord posts, the addon text or anything sent without an officer link.
- **FR-007**: Outside the list, the page MUST NOT show who is an anchor, how many a raid has, or that a split used them. Officers may be sharing their screen.
- **FR-008**: There MUST NOT be a score, a rank or any mark for people who are not anchors.
- **FR-009**: The activity log MUST record that an officer changed the anchors, without saying who was added or removed.

### Key Entities

- **Anchors**: the people officers marked. A person is on the list or not.

## Success Criteria *(mandatory)*

- **SC-001**: On a night with two raids and nobody pinned or saved, neither raid has two more anchors than the other, unless a higher goal needs it.
- **SC-002**: Spreading anchors adds few loot clashes. A trial is in the [plan](./plan.md#trial).
- **SC-003**: An officer adds an anchor in under 15 seconds, once.

## Assumptions

- Officers agree among themselves who the anchors are. The planner doesn't suggest anyone.
- Every officer can see the list, so an officer who raids can see whether they are on it.
- Shep's order stays: a balanced raid beats spreading loot. Anchors are part of balance.
