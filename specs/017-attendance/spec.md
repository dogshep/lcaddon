# Feature Specification: Attendance

**Feature Branch**: `017-attendance`

**Created**: 2026-12-28

**Status**: Approved by Shep on 2026-12-28

**Changed**: 2027-01-01, at Shep's request, the page is one table like the Warcraft Logs attendance page,
with a percentage and a column per night. It replaces the two tabs and the counts described below. The
same day Shep ruled that only 20-player raids count against anyone: missing a 10 or 40-player raid is never
marked absent and is not part of the percentage.

**Input**: An officer asked whether Raid-Helper's attendance would still work, and said that "tracking who's in raid vs benched vs absent might be useful at some point". Shep: "Yes lets plan that out".

## What exists today

- **Raid-Helper** counts every event toward attendance unless that is turned off, and the planner doesn't turn it off. It goes by signups, so it doesn't know who the planner benched or who didn't show up.
- **The planner** already asks **Who raided?** when an officer selects **Finish night**, and saves the answer with that night's signups and rosters. Nothing shows this across nights. The form can't add someone who filled in, and fixing it later means reopening the night and ticking everyone again.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See who raided, sat out or was absent (Priority: P1)

An officer opens **Attendance** from the raid tools. Each player has one row with the recent nights and how often they raided, were benched and were absent.

**Independent Test**: Finish three nights with a raider, a benched person, a cancelled signup and a no-show. Each shows the right word on each night and the right counts.

**Acceptance Scenarios**:

1. **Given** finished nights, **When** an officer opens **Attendance**, **Then** each player's row says Raided, Benched or Absent for each night, by the [counting rules](#how-a-night-counts).
2. **Given** the page, **When** an officer selects the **Benched** heading, **Then** the people benched most come first.
3. **Given** a row, **When** an officer selects the name, **Then** each night is listed with the reason, such as "On the roster, didn't raid" or "Signed up, no spot", and a link to that night.
4. **Given** a night that started but isn't finished, **When** an officer opens the page, **Then** it names that night, links to it and says that it isn't counted yet.
5. **Given** someone seen on only one night, such as a pug, **When** the page opens, **Then** they are left out until the officer ticks **Show people seen once**.

---

### User Story 2 - Record who was really there (Priority: P1)

After the raid, the officer clears no-shows as today and also adds anyone who filled in. A mistake can be fixed later.

**Independent Test**: Finish a night with one no-show and one fill-in, correct one of them afterward, and check attendance and Thursday's split.

**Acceptance Scenarios**:

1. **Given** the **Who raided?** form, **When** an officer picks a name under **Someone filled in**, **Then** that person counts as having raided in that raid, without unlocking the rosters.
2. **Given** a fill-in on Tuesday, **When** Thursday is split, **Then** they stay in the raid they joined, like everyone else who raided.
3. **Given** a finished night, **When** an officer selects **Correct who raided** under **More**, **Then** the form opens as it was saved, and saving changes only who raided.

---

### User Story 3 - Let the addon fill it in (Priority: P3)

An officer who ran the guild's addon pastes its text into the form. Everyone it saw at a boss kill is ticked, and the officer checks the list before saving.

**Independent Test**: Paste a made-up text with one no-show, one fill-in and one unknown name.

**Acceptance Scenarios**:

1. **Given** text from the addon, **When** it is pasted, **Then** ticks and fill-ins follow it, names it can't match are listed, and nothing is saved yet.
2. **Given** nobody ran the addon, **When** a night is finished, **Then** the form works as in User Story 2.

## How a night counts

Each player gets one result per finished night. The first line that fits wins.

| Result | When |
| --- | --- |
| **Raided** | An officer left them ticked, or added them as a fill-in, in any raid that night |
| **Absent** | They were on a saved roster but didn't raid, marked themselves absent, or cancelled after the rosters were locked |
| **Benched** | They signed up as coming, late or bench and got no spot, or an officer benched them |
| **–** (not counted) | They didn't sign up, only said maybe, or removed their signup before the rosters were locked |

- **Signups made elsewhere**: on a night without a Raid-Helper signup, such as December 29, the planner can't know who declined. Only people who raided, were on the roster or were benched by an officer get a result. Everyone else gets a dash.
- **Two raids in one night** count as one night.
- **Alts** count for their main, on the main's row.

### Edge Cases

- With one or two finished nights, everyone is shown, because seeing someone once means little then.
- Someone signs up in Discord one night and is added by hand on another: they share a row if the name added by hand is exactly the in-game name the planner knows for one other person. Otherwise they have two rows. The page never guesses.
- A test night was finished: deleting the night removes it here too.
- An unfinished night in the future isn't mentioned.
- A 10-player night that most people skip: anyone who didn't sign up gets a dash, so it doesn't count against them.
- Someone was there for part of the night: they raided if they killed a boss, as the form says today.
- Two officers correct the same night: the second is told that another officer saved first.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST have an **Attendance** page, linked from the raid tools. Nothing is added to the raid page except **Correct who raided** under **More**.
- **FR-002**: The page and its data MUST only be sent to officers.
- **FR-003**: Results MUST follow the counting rules above, from finished nights only.
- **FR-004**: The page MUST show the last 8 weeks at first and offer all nights. It MUST offer one raid type at a time or all of them. The counts cover every chosen night, while only the newest 8 get their own column. Selecting a name lists them all.
- **FR-005**: It MUST show counts, never a percentage, score or rank. It opens sorted by name.
- **FR-006**: Results MUST be told apart by words or shapes, not only by color, and the page MUST fit a phone without scrolling sideways.
- **FR-007**: The **Who raided?** form MUST offer everyone signed up that night without a spot in that raid, and people from earlier nights, as fill-ins.
- **FR-008**: Officers MUST be able to correct who raided on a finished night without reopening it. The night's rosters, reserves and loot MUST stay as they were.
- **FR-009**: Finishing and correcting MUST be in the activity log, with the names added and removed.
- **FR-010**: Attendance MUST NOT change splits, who gets a spot, or loot. What Finish night already does for Thursday stays.
- **FR-011**: Attendance MUST NOT be posted to Discord or added to the Google Sheet beyond the night's **Raided** column that is there today.

## Success Criteria *(mandatory)*

- **SC-001**: An officer finds how often someone was benched in the last 8 weeks in under 15 seconds.
- **SC-002**: Recording one no-show and one fill-in takes under 30 seconds.
- **SC-003**: Raiders have nothing new to do, and nothing they see changes.
- **SC-004**: It adds no paid service.

## Assumptions

- Shep chose officers only on 2026-12-28. A record of absences can read as a judgment of people, and this can be opened up later but not taken back.
- Officers finish each night. A night nobody finishes is not counted.
- Raid-Helper's own attendance stays on and is not read. It would only repeat the signups the planner already has.

## Out of scope

Reasons for absences, excused absences, minimum attendance, loot priority by attendance, and nights that were never in the planner.
