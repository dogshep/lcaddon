# Feature Specification: Loot History

**Feature Branch**: `002-loot-history`

**Created**: 2026-12-27

**Status**: Draft, waiting for Shep's approval

**Input**: User description: "Record who won what; the guild distributes loot with the Gargul addon and wants it supported." and "Loot splits: people wanting the same item should be spread across raids."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Save the night's loot (Priority: P1)

After a raid, the officer who handed out loot copies Gargul's export, opens the raid night, pastes it and checks the list. One press saves who won what.

**Why this priority**: Nothing else works without it, and loot that is never recorded can't be recovered once Gargul's history is cleared.

**Independent Test**: Paste an export of made-up awards on a test night and check that each item is listed under the right person.

**Acceptance Scenarios**:

1. **Given** a night that has started, **When** an officer pastes a Gargul export, **Then** they see each item, who won it and in which raid, and nothing is saved yet.
2. **Given** the export holds other nights too, **When** it is pasted, **Then** only this night's awards are selected, and the page says how many it left out.
3. **Given** two raids with a loot master each, **When** both exports are pasted, one after the other, **Then** the night has the loot of both and nothing twice.
4. **Given** a winner the page doesn't recognize, **When** the officer picks who it is, **Then** the page remembers that for later nights. If they pick nobody, the award is saved under the character's name, as for a pug.
5. **Given** an item that was disenchanted, **When** it is pasted, **Then** it is listed as disenchanted and counts for nobody.
6. **Given** text that is not a supported export, **When** it is pasted, **Then** the page says what to copy in Gargul and nothing is lost.

---

### User Story 2 - See who won what (Priority: P1)

Raiders see the night's loot on the raid page they already use. Officers open **Loot** and look up a person or an item across all nights.

**Why this priority**: It answers the question the guild asks most, and shows officers whether the records are right.

**Independent Test**: Save loot on two test nights and look up one person and one item.

**Acceptance Scenarios**:

1. **Given** saved loot, **When** anyone opens the raid page, **Then** each raid lists its items and winners.
2. **Given** saved loot, **When** an officer picks a person, **Then** they see everything that person won, on all their characters, newest first.
3. **Given** saved loot, **When** an officer picks an item, **Then** they see who won it, and who has reserved it without winning and for how many weeks.

---

### User Story 3 - Splits that remember (Priority: P2)

When people compete for the same item, the split gives whoever has waited longest the raid with less competition for it, as far as balanced raids allow.

**Why this priority**: This is why the history is kept, but it needs a few recorded weeks first.

**Independent Test**: Split a night where three people reserved one item and one of them went without it for three weeks. That person ends up alone, if roles and buffs allow.

**Acceptance Scenarios**:

1. **Given** three equal people who reserved the same item for two raids, **When** the night is split, **Then** the one who has waited longest is the one without competition.
2. **Given** a split that would favor someone who waited but leave a raid short of a tank, a healer or a needed buff, **When** the night is split, **Then** the balanced raid wins.
3. **Given** someone won an item on Tuesday, **When** Thursday uses the same softres.it sheet, **Then** that reserve no longer counts as contested.
4. **Given** contested items, **When** an officer looks at a raid's notes, **Then** they see how long each person has waited.
5. **Given** no recorded loot yet, **When** a night is split, **Then** the result is the same as today.

---

### User Story 4 - Fix the record (Priority: P2)

An officer corrects a wrong award, adds one that Gargul missed, or removes one.

**Why this priority**: Items get traded or handed out without Gargul, and a wrong record would affect splits.

**Independent Test**: Change a winner, add an item and remove one, then check the person's history.

**Acceptance Scenarios**:

1. **Given** saved loot, **When** an officer changes the winner, **Then** the history follows and the change is in the activity log.
2. **Given** an item handed out without Gargul, **When** an officer adds it by hand, **Then** it counts like any other.
3. **Given** a raid without any awards, **When** an officer selects **No loot tonight**, **Then** the page stops asking for it.

---

### User Story 5 - Loot in the Google Sheet (Priority: P3)

The guild's Google Sheet gets one **Loot** tab with every award.

**Why this priority**: The guild already keeps its nights there, but the site shows the same thing.

**Independent Test**: Save loot and check that the tab has a row for each award.

**Acceptance Scenarios**:

1. **Given** a connected Google Sheet, **When** loot is saved or corrected, **Then** the Loot tab matches it.
2. **Given** Google can't be reached, **When** loot is saved, **Then** it is still saved on the site.

### Edge Cases

- **Raids past midnight**: Gargul's normal export has the date but no time. Awards from the day after are listed separately, and the officer selects them.
- **Two nights on one date**, such as a 10-man and Onyxia: a winner who only raided on the other night is left out. If they raided on both, the officer chooses.
- **The same item twice for one person in one export** is kept twice. The same award from two officers' exports is kept once.
- **An award was moved to someone else in Gargul after the first paste**: the new winner is added, and the officer removes the old one.
- **Loot master's date format, language or realm names**: winner names match with or without the realm. Items match by number, not by name.
- **An item without a known name** shows its number and a Wowhead link.
- **A night is reopened**: its loot stays, but doesn't count toward waiting until the night is finished again.
- **A night is deleted**: its loot goes with it, and the page says so first.
- **Someone reserved but didn't raid**: that week doesn't count as waiting.
- **A week with missing loot** doesn't count as waiting for anyone it could affect, because the tool can't know whether they won.

## Requirements *(mandatory)*

### Functional Requirements

**Recording**

- **FR-001**: Officers MUST be able to paste Gargul's normal award export, and the export Gargul makes for a softres.it sheet if it is available in the guild's version.
- **FR-002**: The tool MUST show what it read, and what it left out and why, before saving.
- **FR-003**: Pasting the same loot again MUST NOT record it twice.
- **FR-004**: Each award MUST keep the item, winner, raid night, raid and day, whether the winner had reserved it, and whether it was an off-spec roll when Gargul says so.
- **FR-005**: Winners MUST be matched to people by the character names the night already knows, then by names officers matched before. The tool MUST NOT guess.
- **FR-006**: Officers MUST be able to add, change and remove awards by hand.
- **FR-007**: A finished night without loot MUST remind officers, but never block them.

**Viewing**

- **FR-008**: The raid page MUST list the night's loot for everyone with its link.
- **FR-009**: Only officers MUST be able to see the history across nights and how long people have waited.

**Splitting**

- **FR-010**: Waiting MUST be counted per person and item: the weeks they raided with that item reserved without winning it, since they last won it.
- **FR-011**: Waiting MUST only decide between splits that are equal on weekly saves, tank and healer numbers, needed buffs and even roles. The order in the [first feature's FR-009](../001-raid-night-planner/spec.md) stays.
- **FR-012**: A contested item from the loot to spread first MUST always matter more than any other item, however long someone waited.
- **FR-013**: A reserve that was already won on the same sheet MUST NOT count as contested.
- **FR-014**: How much someone has won in total MUST NOT affect splits.

**Everything else**

- **FR-015**: Every change to loot MUST be in the activity log, without the pasted text.
- **FR-016**: Saved loot MUST be written to a Loot tab when a Google Sheet is connected, and a Google problem MUST NOT stop saving.
- **FR-017**: Tests and examples MUST use made-up characters.

### Key Entities

- **Award**: an item, who won it, the night and raid, the day, whether it was reserved, and where the record came from.
- **Character name**: a person's in-game name, shared with [the in-game addon](../../docs/roadmap.md) (004).
- **Waiting**: worked out from awards and past reserves. It is never typed in or stored as a score.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An officer records a raid's loot in under 1 minute after copying the export.
- **SC-002**: After three weeks, at least 95% of awards match a person without help.
- **SC-003**: Pasting an export twice adds nothing.
- **SC-004**: Splits are never worse on tanks, healers, buffs or even roles because of loot history.
- **SC-005**: An officer finds who won an item, or what a person won, in under 15 seconds.
- **SC-006**: The feature adds no noticeable monthly cost.

## Assumptions

- Loot is handed out through Gargul, so its history is complete enough to copy after each raid. The guild's own addon (004) may later do the same job, and its awards are recorded the same way.
- History starts with the first night saved in the planner. Older Gargul history is not brought in.
- Awards only affect which raid people are placed in. Rolls in game stay as they are, and the tool never tells a loot master who should win.
- Reading loot straight from the game without copying belongs to the in-game addon (004). This feature leaves room for it.

## Questions for Shep

Each has a suggested answer that the plan uses until Shep says otherwise.

| # | Question | Suggested answer |
| --- | --- | --- |
| 1 | How should past loot affect splits? | Whoever waited longest for an item gets less competition for it. Total loot won doesn't count. |
| 2 | Who sees loot? | Everyone sees each night's loot on its page. Only officers see the full history and waiting weeks. |
| 3 | Should loot from before the planner be brought in? | No. Start with the first raid in the new year. |
