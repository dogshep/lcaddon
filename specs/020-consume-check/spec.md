# Feature Specification: Consume check

**Feature Branch**: `020-consume-check`

**Created**: 2026-12-29

**Status**: Approved by Shep on 2026-12-29, with one change: everyone can see the results, not only officers

**Input**: Shep: "link a Warcraft Logs log for a WoW Forever raid night to it [...] and it should check all of the logs and everything else to see how people are doing in terms of consumes. Use the consume list from Wowhead for each spec for what they recommend, and then point out things. Some consumes should easily be mentioned as super easy or required versus optional. Things like flasks are always required, but something like elixir of force would be optional." Then: "Let's build it straight into the site".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See who was missing what (Priority: P1)

After a raid, an officer opens **Consumes**, picks the night and pastes its Warcraft Logs link. For everyone who opens the page, it lists every raider with what they had on each boss, compared with Wowhead's list for their spec, and starts with what stands out.

**Independent Test**: Read a made-up report with one fully prepared raider, one without a flask, one with the wrong flask and one who used no potion. Each shows the right result.

**Acceptance Scenarios**:

1. **Given** a night and a report link, **When** an officer saves the link, **Then** each raider has a row that shows flask, food, elixirs, weapon and potions over the bosses killed, such as "Flask 7 of 9".
2. **Given** the results, **When** the page opens, **Then** missing required consumes are listed first, by consume, such as "No flask: Moro (9 bosses), Tann (2 bosses)".
3. **Given** a row, **When** an officer selects the name, **Then** they see each boss, what the raider had, what was missing and what Wowhead lists for that spec.
4. **Given** something the log doesn't record, such as weapon oils in some logs, **When** the page shows it, **Then** it says "Not in this log" and never counts it as missing.
5. **Given** a night with two raids and two reports, **When** both links are saved, **Then** both are counted and each boss says which raid it was in.

---

### User Story 2 - Required, easy and optional (Priority: P1)

Every consume carries one of three labels, so a missing flask doesn't look like a missing Elixir of Minor Force.

**Independent Test**: A raider with every required consume and nothing else shows no warning. The optional ones are listed only in their details.

**Acceptance Scenarios**:

1. **Given** a missing **Required** consume, **When** the page opens, **Then** it is in the list at the top.
2. **Given** a missing **Easy win**, **When** the page opens, **Then** it is in a second, quieter list.
3. **Given** a missing **Optional** consume, **When** the page opens, **Then** it only shows in that raider's details.

---

### User Story 3 - Check without Warcraft Logs (Priority: P2)

When Warcraft Logs is down or has no key, an officer picks the combat log file from their own computer instead. It is read in the browser and never uploaded. Only the results are saved.

**Why this priority**: the project rules ask for a manual way to do every import.

**Independent Test**: The same made-up raid, as a report and as a file, gives the same results.

### User Story 4 - Check a raid that isn't in the planner (Priority: P1)

*Asked for by Shep on 2026-12-29. Waiting for approval.*

An officer checks the report of a raid with no raid night here, such as an older one, and it stays saved on its own.

**Independent Test**: Save a report on its own, open the page as a raider and pick it from the list. No raid night was added or changed.

**Acceptance Scenarios**:

1. **Given** any report link, **When** an officer selects **Check another report** and saves it, **Then** its results show under the report's own name and date.
2. **Given** saved reports, **When** anyone opens the list, **Then** they are in it with the raid nights, newest first.
3. **Given** a report from another day than the chosen night, **When** the page warns about it, **Then** **Save it on its own** is offered first, and **Save it on this night anyway** second.
4. **Given** a report that is saved on its own, **When** an officer removes it, **Then** its results are gone and the raid nights are as they were.

## The three labels

| Label | What it covers |
| --- | --- |
| **Required** | A flask, a food buff and the spec's main elixirs |
| **Easy win** | A weapon oil or stone, the cheap second elixirs, and at least one potion on each boss killed |
| **Optional** | Everything else on the spec's list, such as Elixir of Minor Force, Gift of Arthas, Blasted Lands buffs, alcohol, Dragonbreath Chili, runes and explosives |

What this means for each spec is in [the consume lists](./contracts/consume-lists.md). Wowhead lists consumes but mostly doesn't rank them, so **the labels are our own choice** and Shep's approval covers them.

## How a boss counts

- Only bosses killed count at first. **Include wipes** adds the rest, because most buffs other than flasks are lost on death and wipes would make everyone look worse.
- A buff counts if the raider had it when the boss was pulled. One added during the fight counts too, and says "after the pull".
- A cheaper version of the same consume counts, and the details name it.
- A flask that isn't on the spec's list shows as "Different flask", not as missing.
- The four Natural flasks give their bonus only in Hyjal Summit and the Barrow Deeps. In Onyxia's Lair they show as "Bonus doesn't work here".
- An Intellect or Spirit elixir is never asked for, because the class buffs give the same stat and they don't stack.
- Only bosses the raider was in count for them.

### Edge Cases

- The log has no spec for someone: their planner signup's spec is used if the in-game name matches exactly. Otherwise an officer picks it, and until then only flask and food are checked.
- Someone changed spec between bosses: each boss uses the spec they had.
- The report is private, deleted or from another game version: the page says so and how to fix it.
- The report is still being uploaded: the results say when they were read, and **Read again** updates them.
- Warcraft Logs is down later: the saved results stay, with their age.
- A report from another evening: the page says its date doesn't match and asks before saving.
- A consume nobody has listed yet: it is ignored, and a new entry in the game data adds it.

## Requirements *(mandatory)*

- **FR-001**: There MUST be a **Consumes** page, linked from the home page for everyone and from the raid tools menu for officers. Nothing is added to the raid page.
- **FR-002**: Everyone MUST be able to see the results without a login. The report links and the links to raid nights MUST only be sent to officers, and only officers can add, change or remove a report or pick a spec.
- **FR-003**: An officer MUST be able to save up to 4 report links on a night, change them and remove them.
- **FR-004**: Reports MUST be read through Warcraft Logs' own API, on the server. The key MUST stay in Azure.
- **FR-005**: The consume lists and labels MUST be game data, with the date each Wowhead guide was last updated.
- **FR-006**: "Missing" and "Not in this log" MUST never look the same.
- **FR-007**: Results MUST use words or shapes, not only color, and the page MUST fit a phone without scrolling sideways.
- **FR-008**: The page MUST show counts, never a score or rank of people.
- **FR-009**: Saving, changing and removing a report MUST be in the activity log, without the link.
- **FR-010**: Consumes MUST NOT change splits, spots, loot or attendance.

- **FR-011**: An officer MUST be able to save a report without a raid night, read it again, pick specs in it and remove it. Everyone can see its results, like any other.
- **FR-012**: The same report MUST NOT be saved on its own twice. Saving it again opens the saved one.

## Success Criteria *(mandatory)*

- **SC-001**: An officer goes from a report link to a list of who had no flask in under a minute.
- **SC-002**: On one real raid, checked by hand against Warcraft Logs for five raiders, nobody is wrongly called missing.
- **SC-003**: Raiders have nothing new to do, and can look up their own row.
- **SC-004**: It adds no paid service.

## Assumptions

- Shep chose to show the results to everyone. The site has no raider login, so that means anyone with the address, like the loot history.
- Shep makes a free Warcraft Logs key and saves it in Azure, as was done for Raid-Helper.
- Reports are public or unlisted. Private ones need a personal login and are not read.

## Out of scope

Posting results to Discord, trends across nights, gear enchants, consume prices, finding the guild's reports automatically, and protection potions by boss.
