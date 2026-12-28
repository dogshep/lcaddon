# Feature Specification: Shorter Raid Page

**Feature Branch**: `014-raid-page-layout`

**Created**: 2026-12-28

**Status**: Waiting for Shep's approval. Merging this plan approves it

**Input**: Shep: "as we expand things we are starting to bloat the raid page. Brainstorm ways to make this easier to manage and cleaner". On 2026-12-28 Shep chose "Rosters plus one switching box" after seeing [a mockup](https://claude.ai/artifact/KpToY5cqp217YWht3CoBxn).

## What exists today

With 28 made-up signups, an officer's raid page is 4.4 screens long on a computer and 10 on a phone. The list under "Signups and reserves" is 41% of it on both. Reserves show in three places: on each raid's card, in the Soft reserves table and in the signup list. An officer sees up to seven buttons and three links at the top, and five more tools at the very bottom. On the day the Soft reserves table was released, Shep could not find it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find any list without hunting for it (Priority: P1)

Someone opens a raid night and sees the rosters. One box below them shows Reserves, Signups, Boss jobs or Loot, and its buttons are always on screen.

**Independent Test**: Open a night on a phone. Without scrolling, select **Signups**, and see the signup list.

**Acceptance Scenarios**:

1. **Given** a night that isn't finished, **When** someone opens it, **Then** the box shows Reserves. On a finished night it shows Loot.
2. **Given** any scroll position, **When** someone looks at the screen, **Then** the box's buttons are on it. The only exception is while an officer has a person selected, when the bar for that person may cover them.
3. **Given** the rosters fill the screen, **When** someone selects a button, **Then** the page moves to the box and shows that list.
4. **Given** an officer changed boss jobs or typed in the loot form without saving, **When** they look at another list and come back, **Then** nothing they entered is lost.
5. **Given** a character who reserved but matches no signup, **When** an officer looks at the buttons, **Then** the Signups button says how many there are to match.

---

### User Story 2 - See what to do next (Priority: P1)

An officer sees one yellow button for the night's next step. Tools they need less often are under **More**.

**Independent Test**: Take a night from signups to finished using the yellow button each time.

**Acceptance Scenarios**:

1. **Given** each stage of a night, **When** an officer opens it, **Then** the yellow button is the one in this table, and only the buttons listed show beside it and **More**.

   | Stage | Yellow button | Beside it |
   | --- | --- | --- |
   | Nobody is in a raid | Split into raids | Last rosters |
   | Rosters are a draft | Lock rosters | Split again, Last rosters |
   | Locked, not posted | Post rosters to Discord | Finish night |
   | Locked and posted | Finish night | Update rosters in Discord |
   | Finished, no loot yet | Paste loot from Gargul | |
   | Finished with loot | None | |

2. **Given** any stage, **When** an officer opens **More**, **Then** every other tool the page has today is there, in the groups Share, Change and Look up, with Delete last.
3. **Given** an officer picks a tool with a form, **When** it opens, **Then** the form shows above the rosters with a way to close it.
4. **Given** rosters with unsaved changes, **When** an officer looks for Save, **Then** the save bar works as it does today.
5. **Given** a raider, **When** they open the page, **Then** they see none of these buttons.

---

### User Story 3 - See a whole raid at once (Priority: P2)

The rosters take less room, so both raids fit on one computer screen and one raid fits on about one phone screen.

**Independent Test**: Compare the page's length with the numbers above.

**Acceptance Scenarios**:

1. **Given** a raid, **When** someone looks at its card, **Then** the tanks, healers and damage are one sentence, followed by what is missing and what is open for pugs.
2. **Given** a phone and a night with several raids, **When** someone opens it, **Then** one raid shows, with a button for each raid.
3. **Given** a phone and a person selected in Raid 1, **When** the officer switches to Raid 2 and selects a spot, **Then** the person moves there.
4. **Given** an item several people in one raid want, **When** someone looks for it, **Then** the Reserves table shows it, with tier pieces marked. The raid card no longer repeats it.

---

### User Story 4 - Raiders see themselves first (Priority: P2)

A raider types their name once. From then on, each raid page opened on that device starts with their raid, group, reserves and boss jobs.

**Independent Test**: Type a name, open another night on the same device, and see that person's raid at the top.

**Acceptance Scenarios**:

1. **Given** a raider who picked their name, **When** they open a night they are in, **Then** the page starts with their raid, group, start time, reserves, how many in their raid want each, and their boss jobs. On a phone, their raid is the one that shows.
2. **Given** the name has not signed up for this night, **When** the page opens, **Then** it says so and links to the signup.
3. **Given** a shared device, **When** someone selects **Not you?**, **Then** the name is forgotten and they can type another.
4. **Given** an officer, **When** they open the page, **Then** their own summary does not show, so their page stays short.

---

### User Story 5 - Search once (Priority: P3)

One search finds people and items, in place of "Find your raid" and "Find an item".

**Independent Test**: Type part of a name and part of an item, and see each found.

**Acceptance Scenarios**:

1. **Given** part of a person's name, **When** it is typed, **Then** their spot in the rosters is marked, and Reserves and Signups show only what fits.
2. **Given** part of an item's name, **When** it is typed, **Then** Reserves shows that item, and Signups shows who reserved it.
3. **Given** something that matches nothing, **When** it is typed, **Then** the page says so.

### Edge Cases

- One raid in the night: no raid buttons on a phone.
- A 40-player raid: eight groups, in the same tighter rows.
- No raid type has boss jobs turned on: the Boss jobs button is left out.
- Nobody is in a raid yet: raiders see the box right under the title.
- People not in a raid: they stay visible under the rosters. With nobody left out, an officer sees one line that still accepts a dropped person.
- Warnings, such as a cancelled signup after locking, stay at the top and are never inside the box or under **More**.
- The browser can't remember a name: the page works as if none was typed.
- A name fits two people: the page lists both to choose from.

## Requirements *(mandatory)*

- **FR-001**: The raid page MUST stay one page with one link. Rosters MUST always show, once there are any.
- **FR-002**: Reserves, Signups, Boss jobs and Loot MUST share one box that shows one at a time, without loading a page.
- **FR-003**: The box's buttons MUST stay on screen while scrolling, on computers and phones.
- **FR-004**: Switching lists or raids MUST NOT lose anything typed or changed.
- **FR-005**: Each stage of a night MUST have at most one yellow button, and tools not listed for the stage MUST be under **More**.
- **FR-006**: Nothing officers or raiders can do today may be removed.
- **FR-007**: Anything that needs attention MUST show without opening a list or a menu.
- **FR-008**: The remembered name MUST stay in the person's own browser and MUST NOT be sent anywhere.
- **FR-009**: The buttons and the menu MUST work with a keyboard and a screen reader. On a touch screen, spots and buttons MUST stay at least 44 pixels high.
- **FR-010**: The page MUST NOT scroll sideways on a phone.
- **FR-011**: A later feature MUST go into the box, under **More** or on its own page. A new section on the raid page needs Shep's yes.

## Success Criteria *(mandatory)*

- **SC-001**: With the same 28 made-up signups, an officer's page with Reserves showing is at most 1.7 screens on a computer (4.4 today) and 3 on a phone (10 today).
- **SC-002**: Any list is one press away from anywhere on the page.
- **SC-003**: The feature adds no cost and stores nothing new on the server.

## Assumptions

- "One page" means one link and nothing to load, not every list open at once. Shep accepted seeing one list at a time by choosing this layout.
- **Last rosters** stays a button while planning, although the mockup put it under **More**. Shep asked for it to be easy to reach, and [013](../013-last-rosters/spec.md) promises one press.
- The other pages of the site stay as they are.
