# Feature Specification: Raid Night Planner

**Feature Branch**: `001-raid-night-planner`

**Created**: 2026-12-26

**Status**: Approved 2026-12-26

**Input**: User description: "One page per raid night that reads our Raid-Helper signup and softres.it sheet, splits people into balanced raids, spreads contested loot where it can, and lets officers make the final call."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the whole raid night on one page (Priority: P1)

An officer pastes the night's Raid-Helper event link and softres.it link. The tool shows
one page with everyone who signed up, their class and role, and what they reserved.
Raiders open the same page from a shared link.

**Why this priority**: Everything else depends on this data, and one simple page is the main thing worth keeping from oxm.gg.

**Independent Test**: Create a night from a real event and sheet, then compare the page with both sites.

**Acceptance Scenarios**:

1. **Given** a Raid-Helper event with 28 signups, **When** an officer adds its link, **Then** all 28 appear with class, spec, role and status.
2. **Given** a softres.it sheet for the same night, **When** an officer adds its link, **Then** each person's reserves appear beside their signup.
3. **Given** a signup and a reserve made with the same Discord user, **When** the page loads, **Then** they are matched even if the names differ.
4. **Given** a reserve with no Discord user, **When** an officer matches it to a signup once, **Then** later nights match it automatically.
5. **Given** a person without a reserve, or a reserve without a signup, **When** the page loads, **Then** it is flagged.
6. **Given** a raider or pug with the page link, **When** they open it, **Then** they see it without logging in and cannot edit it.
7. **Given** softres.it cannot be read automatically, **When** an officer pastes its export, **Then** the same reserves appear.

---

### User Story 2 - Split signups into balanced raids (Priority: P1)

An officer presses Split. The tool suggests rosters that share out roles, buffs and open
pug spots evenly, then spreads contested loot where it can.

**Why this priority**: Splitting by hand is the biggest weekly job.

**Independent Test**: Split made-up signup lists of 20, 28, 39 and 45 people into two 20-player raids and check the results against the rules.

**Acceptance Scenarios**:

1. **Given** 28 signups for two 20-player raids, **When** the officer splits, **Then** each raid gets 14 people and shows 6 open pug spots.
2. **Given** enough tanks and healers, **When** the officer splits, **Then** each 20-player raid has 2 to 3 tanks and 4 to 5 healers.
3. **Given** four people who reserved the same item, **When** a balanced split allows it, **Then** they are spread two and two.
4. **Given** spreading an item would leave a raid short of a tank, healer or needed buff, **When** the officer splits, **Then** balance wins and the page shows the item as contested.
5. **Given** 45 signups for two 20-player raids, **When** the officer splits, **Then** 5 people are listed as benched.
6. **Given** a missing role or buff, **When** the split is shown, **Then** the page names what each raid lacks, so officers know which pugs to find.

---

### User Story 3 - Adjust, lock and share rosters (Priority: P1)

An officer moves people between raids, groups and the bench, then locks the rosters and
shares the link.

**Why this priority**: Officers make the final call, and raiders need one clear answer.

**Independent Test**: Move people, lock the night, change a signup in Raid-Helper and confirm that the rosters stay put.

**Acceptance Scenarios**:

1. **Given** a suggested split, **When** an officer moves a person, **Then** role, buff and contested-item notes update at once.
2. **Given** an officer has pinned a person to a raid, **When** the tool splits again, **Then** that person stays there.
3. **Given** locked rosters, **When** someone signs up or cancels, **Then** the page flags the change and the rosters stay as they are.
4. **Given** someone without the officer link, **When** they try to change a roster, **Then** the change is refused.
5. **Given** rosters on the page, **When** an officer splits again, **Then** the page lists who changed raid, who was added and who came out, and marks those people in the raids.

---

### User Story 4 - Keep raid groups together through the week (Priority: P2)

On Thursday, the tool knows which raid each character entered on Tuesday and keeps them
in it.

**Why this priority**: Killing a boss saves a character to that raid for the week, so moving them on Thursday could lock them out.

**Independent Test**: Record Tuesday's rosters, split Thursday and confirm that nobody changes raid.

**Acceptance Scenarios**:

1. **Given** a character raided in Raid 1 on Tuesday, **When** Thursday is split, **Then** they are placed in Raid 1 or benched, never in Raid 2.
2. **Given** a person who missed Tuesday, **When** Thursday is split, **Then** they can fill either raid.

---

### User Story 5 - Plan Onyxia's Lair and the 10-player raids (Priority: P2)

An officer adds Onyxia's Lair to a raid night, or plans up to four 10-player raids on
other nights with their own sheet.

**Why this priority**: These are weekly goals, but the two 20-player raids come first.

**Independent Test**: Plan one 40-player raid on a Tuesday, and three 10-player raids on different nights.

**Acceptance Scenarios**:

1. **Given** a Tuesday with two 20-player raids, **When** an officer adds Onyxia's Lair, **Then** it can use its own signup or the night's signup, and its own sheet or a shared one.
2. **Given** only enough people for three 10-player raids, **When** the officer splits, **Then** three are filled and the fourth is not forced.
3. **Given** a player with a main and alts, **When** 10-player raids are split, **Then** mains are placed first and one player is never in two raids at the same time.

---

### User Story 6 - Look back and export (Priority: P3)

An officer opens past nights and reads them in the guild's Google Sheet, where each night has its own tab.

**Why this priority**: Useful for the record, but not needed on the first raid night.

**Independent Test**: Lock and finish a night, then compare its tab with the page.

**Acceptance Scenarios**:

1. **Given** a connected Google Sheet, **When** a night's signups, reserves or saved rosters change, **Then** its tab shows them before the rosters are locked, and who raided once the night is finished.
2. **Given** a person in a night's tab, **When** an officer writes a note about them in the sheet or on the page, **Then** officers see it in both places, and it stays with that person when rows move.
3. **Given** Google cannot be reached, **When** an officer locks a night, **Then** the lock still works and the page offers to try the sheet again.

### Edge Cases

- A person signs up twice, or changes class after the split.
- A Raid-Helper status is Late, Tentative, Bench or Absence. Late and Tentative people are placed and marked. When spots run out, Going comes first, then Tentative, then Late (Shep, 2027-01-01). Tentative people never call for another raid, and the others are not placed. A 10-player raid prefers two tanks and two healers of different classes, among people with the same status (Shep, 2027-01-01). Among people with the same claim to a spot (main or alt, status, whether they missed last week, number of nights they can come), one who brings a missing buff goes before one who signed up first, and they may trade nights to cover more buffs (Shep, 2027-01-01).
- A sheet is locked, deleted or made for another raid.
- Two characters have the same or similar names.
- Raid-Helper or softres.it is down on raid night.
- Too few tanks or healers for both raids.
- Fewer than 21 signups for two 20-player raids. The tool suggests one raid.
- Two officers edit the same roster at once.

## Requirements *(mandatory)*

### Functional Requirements

**Import and page**

- **FR-001**: Officers MUST be able to create a raid night from a Raid-Helper event link and a softres.it link.
- **FR-002**: The tool MUST read signups and reserves automatically, and refresh them on request.
- **FR-003**: Officers MUST be able to paste a softres.it export, or add a person by hand, if automatic reading fails.
- **FR-026**: On a night without a Raid-Helper signup, officers MUST be able to add everyone who reserved on softres.it in one press. Each person keeps the Discord user, class and spec from the sheet. Nobody already on the list is added again or changed, and someone whose Discord user has two characters is added once, with the other left for an officer. The page MUST name anyone whose spec it does not know. Officers can remove anyone they added.
- **FR-004**: The page MUST show signups, reserves, rosters, bench, open spots and flags together.
- **FR-027**: The signup list MUST mark each item that more than one person reserved with how many people reserved it, and let anyone highlight everyone who reserved it. People who aren't coming don't count.
- **FR-005**: The page MUST show when its data was last updated and keep the last good data if a refresh fails.
- **FR-006**: Anyone with the page link MUST be able to view it without an account.
- **FR-007**: The tool MUST match signups to reserves by the Discord user both sites already record. For anyone it cannot match, it MUST let an officer match them once and remember it.

**Splitting**

- **FR-008**: The tool MUST suggest rosters for 10, 20 and 40-player raids, using that raid's fixed size.
- **FR-009**: The tool MUST weigh goals in this order: weekly raid saves, tank and healer numbers, needed buffs, equal pug spots, an even mix of roles, spreading anchors ([015](../015-anchors/spec.md)), spreading loot, keeping friends together, nobody sitting out.
- **FR-010**: When signups fall short, the tool MUST keep the number of open pug spots per raid within one of each other.
- **FR-011**: The tool MUST spread people who reserved the same item when higher goals allow. Officers MUST be able to mark items, such as tier pieces and weapons, as more important.
- **FR-012**: The tool MUST list missing roles, missing buffs and contested items for each raid.
- **FR-013**: Officers MUST be able to change tank, healer and buff targets for each raid type.
- **FR-014**: Officers MUST be able to set optional "keep together" and "keep apart" pairs.
- **FR-015**: Splitting the same data again MUST give the same result.
- **FR-027**: After splitting again, the page MUST show the officer what that split changed, compared with the rosters on the page just before it, saved or not. It lists people by change (moved from one raid to another, added to a raid, out of a raid), marks each of them in their new raid with where they came from, and names raids where only the groups changed. If nothing changed, it says so. Moving someone by hand afterward updates the list. It goes away when the rosters are saved or discarded. Raiders never see it, and the first split of a night does not show it.

**Editing and access**

- **FR-016**: Officers MUST be able to move, pin and bench people, then lock rosters.
- **FR-028**: Before locking, officers MUST be able to clear the rosters in one press. It empties every raid, removes the pins and lets everyone sitting out back into splits. Like any other change, only that officer sees it until they save, and they can discard it.
- **FR-017**: Only someone with the officer link MUST be able to make changes, and officers MUST be able to replace that link.
- **FR-018**: After locking, new signups and cancellations MUST be flagged without changing the rosters.
- **FR-019**: The tool MUST warn an officer whose edit would overwrite another officer's newer edit.
- **FR-020**: Public pages MUST NOT show Discord IDs or private officer notes.

**Week, history and later features**

- **FR-021**: The tool MUST keep a character in the same raid for the rest of the weekly reset once officers confirm they raided there.
- **FR-022**: The tool MUST save each night's signups, reserves and final rosters, and write them to a tab in the guild's Google Sheet.
- **FR-023**: Saved rosters MUST identify each character, role, raid and group, so boss assignments and loot history can be added later.

**Sheets and groups across the week**

- **FR-024**: Officers MUST be able to give each raid its own softres.it sheet or share one across raids and nights. The Tuesday and Thursday 20-player raids share one sheet for the week, so reserves carry over.
- **FR-025**: On Thursday, each raid MUST continue Tuesday's raid with the same group. New people MAY fill its open spots. Nights on other days are separate runs with their own people, even when their raids have the same names, unless officers give them the same softres.it sheet. A separate night never waits for another to be finished.

### Key Entities

- **Raid night**: a date and time, its signup event and one or more raids.
- **Sheet**: a softres.it sheet, used by one or more raids on one or more nights.
- **Raid**: a raid type and size, start time, groups, roster and lock state.
- **Player**: a person who may own several characters.
- **Character**: name, class, spec, role, and whether it is a main or alt.
- **Signup**: a player's status and chosen class and spec for a night.
- **Reserve**: an item a character wants on a given sheet.
- **Item**: name, raid, boss and importance.
- **Weekly save**: which raid a character is tied to until the reset.
- **Split rules**: role and buff targets, pairs, and important items.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An officer goes from two links to a suggested split in under 3 minutes.
- **SC-002**: A split of 40 people appears within 10 seconds.
- **SC-003**: After the first two weeks, at least 95% of regular raiders match without officer help.
- **SC-004**: When signups include enough tanks and healers, every suggested raid meets its targets.
- **SC-005**: In three real raid weeks, officers move no more than 5 people a night after the suggested split.
- **SC-006**: Raiders and pugs can find their raid within 30 seconds of opening the link, on a phone or computer.
- **SC-007**: Running costs stay within a few dollars a month.

## Assumptions

- Both 20-player raids run side by side on Tuesday and Thursday, 8 to 11 PM Eastern.
- Each person gets 2 different reserves per sheet. The guild uses no hard reserves and no duplicate reserves.
- softres.it includes a Discord user for people who sign in there, and leaves it out for the rest.
- Pugs sign up in Raid-Helper and reserve on the same sheet as everyone else.
- Tuesday and Thursday each have their own Raid-Helper event.
- The 10-player raids have their own sheet, and Onyxia's Lair may have one.
- Default targets for 10-player raids are 2 tanks and 2 healers.
- Default targets for Onyxia's Lair are at least 2 tanks and at least 3 healers.
- The 10-player raids and Onyxia's Lair have their own signups. Officers can still put several raids on one signup.
- The needed-buff list starts from a published WoW Forever guide and officers correct it.
- Officers share one private link.
- Recording loot, creating events and sheets, posting to Discord, boss assignments and the in-game addon are separate features in [the roadmap](../../docs/roadmap.md).
