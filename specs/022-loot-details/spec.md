# Feature Specification: Loot Names, Icons and Rolls

**Feature Branch**: `022-loot-details`

**Created**: 2026-12-29

**Status**: Approved by Shep on 2026-12-29. Built.

**Input**: Shep, with a picture of imported loot listed as "Item 279488": "I'd like to see the item icon from wowhead, and the name of the loot. Also if it can show if it was a MS or OS roll".

## What is wrong today

- An item shows its number when it is neither in the planner's short list nor on the night's softres.it sheet. Loot recorded without a raid night has no sheet, so most of it is numbers.
- There are no icons.
- The export the planner reads only says whether an award was marked off-spec. It can't tell a main-spec roll from an item handed out without a roll.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what the item is (Priority: P1)

Anyone who opens **Loot** sees each item's icon and name, in the color of its quality.

**Acceptance Scenarios**:

1. **Given** saved loot with only a number, **When** someone opens **Loot** or the raid's page, **Then** it shows the name and icon. Nobody has to paste it again.
2. **Given** an item from a new raid, **When** it is imported, **Then** its name and icon show without a change to the planner.
3. **Given** Wowhead doesn't answer, **When** the page opens, **Then** the loot is still listed, with the name if it is known, and the planner tries again later.

---

### User Story 2 - See how it was won (Priority: P1)

An officer pastes Gargul's **Detailed (JSON)** export. Each item shows **MS** or **OS** for the winning roll.

**Acceptance Scenarios**:

1. **Given** a Detailed export, **When** it is checked and saved, **Then** each award shows what the winner rolled as, also when someone other than the loot master made the export.
2. **Given** an award without a roll type, such as one handed out directly, **When** it is shown, **Then** it has no MS mark. It shows **OS** if Gargul marked it off-spec.
3. **Given** loot that was saved from the older export, **When** the Detailed export for the same day is pasted, **Then** the roll types are added to that loot and nothing is saved twice.
4. **Given** an officer corrects an award or adds one by hand, **When** they pick **Roll**, **Then** they can choose main spec, off-spec or not known.
5. **Given** the older export, **When** it is pasted, **Then** it works as before.

### Edge Cases

- Gargul's own name for a roll, such as a guild's extra bracket, is shown as it is.
- A Detailed export holds every roll and who made it. Only the winning roll's type is saved.
- An item number Wowhead doesn't know keeps its number and link.

## Requirements *(mandatory)*

- **FR-001**: Names and icons MUST come from the item number and MUST NOT need a list that someone keeps up to date.
- **FR-002**: Each item MUST be looked up once and then remembered. A failed lookup MUST NOT stop loot from being shown or saved.
- **FR-003**: Nothing about the guild or its people may be sent to Wowhead, only item numbers.
- **FR-004**: An award MUST NOT be shown as MS unless the export or an officer says so.
- **FR-005**: The **Loot** tab of the Google Sheet MUST get the names and a **Roll** column.

## Success Criteria *(mandatory)*

- **SC-001**: Every item in Shep's picture shows its name and icon.
- **SC-002**: The feature adds no cost and no step for raiders.

## Not included

- The other rolls on an item, and the numbers that were rolled.
- Icons on reserves and other lists.
