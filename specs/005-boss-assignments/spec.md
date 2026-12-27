# Feature Specification: Boss Assignments

**Feature Branch**: `005-boss-assignments`

**Created**: 2026-12-27

**Status**: Shep answered the open questions on 2026-12-27. Merging the plan approves building it

**Input**: User description: "Auto assignment should do nothing currently, but we want to be able to, if future raids require assignments for different things, like this person needs to sheep this person, that setup is available to easily automatically do."

A **job** is one thing on a boss that needs a named person, such as "Sheep the Moon target" or "Interrupt Shriek, second". Each raid has a **job list**. The tool picks people for the jobs from the saved roster, and an officer has the last word.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fill the jobs (Priority: P1)

An officer has saved the rosters. They press **Fill jobs** on a raid and every job gets a person who can do it. Jobs nobody can do stay open, and the page says what is missing.

**Independent Test**: Fill a made-up 20-person raid and check each job against the person's class.

**Acceptance Scenarios**:

1. **Given** a job that needs a sheep, **When** jobs are filled, **Then** a mage in that raid gets it.
2. **Given** two interrupts, only two people who can interrupt, and one of them could also remove curses, **When** jobs are filled, **Then** both interrupts are filled and someone else removes curses if anyone can.
3. **Given** no one in the raid can do a job, **When** jobs are filled, **Then** it stays open and says which classes could do it.
4. **Given** more jobs on a boss than people for them, **When** jobs are filled, **Then** someone gets a second job there and the page points it out. A tank is never given a job on top of tanking.
5. **Given** the same roster and job list, **When** jobs are filled twice, **Then** the result is the same.
6. **Given** two raids at the same time, **When** each is filled, **Then** each uses only its own people.

---

### User Story 2 - Change a job by hand (Priority: P1)

An officer picks a different person for a job, leaves it empty, or adds a job just for tonight, then saves.

**Independent Test**: Swap two people, fill again, and see that the swap is kept.

**Acceptance Scenarios**:

1. **Given** a filled job, **When** an officer chooses who does it, **Then** people who can do it are listed first, and anyone else in the raid can still be chosen with a warning.
2. **Given** jobs that already have people, **When** an officer presses **Fill jobs** again, **Then** only open jobs change.
3. **Given** an officer wants a fresh start, **When** they press **Clear jobs**, **Then** the jobs are empty and nothing is saved until they save.
4. **Given** two officers change the same night's jobs, **When** the second saves, **Then** they are told and nothing is lost unnoticed.

---

### User Story 3 - See my jobs (Priority: P1)

A raider opens the raid page, finds their name and sees their jobs. Nobody needs an account.

**Independent Test**: Open the raider link on a phone, search for a name and read that person's jobs.

**Acceptance Scenarios**:

1. **Given** saved jobs, **When** a raider finds their name, **Then** their jobs are listed boss by boss beside their raid and group.
2. **Given** saved jobs, **When** anyone opens the page, **Then** each raid shows all its jobs in boss order.
3. **Given** a raid whose jobs are off, **When** anyone opens the page, **Then** nothing about jobs is shown.

---

### User Story 4 - Keep up with roster changes (Priority: P1)

Someone cancels or is moved to the other raid after the jobs are set. The page shows which jobs lost their person, and **Fill jobs** covers only those.

**Independent Test**: Fill, move the only interrupter to the other raid, and check that one job is open and the rest are unchanged.

**Acceptance Scenarios**:

1. **Given** a person with a job, **When** they are no longer in that raid, **Then** the job shows as open and names who had it.
2. **Given** a person with a job who cancelled in Raid-Helper but is still on the roster, **When** an officer looks at the jobs, **Then** the job has a warning.
3. **Given** a locked roster, **When** an officer changes jobs, **Then** it works without unlocking the roster.

---

### User Story 5 - Set up a raid's job list (Priority: P1)

An officer opens the job list of a raid, turns it on, and adds, changes, reorders or removes jobs. Every raid starts with an empty list, because the current raids don't need assignments. A new raid is set up this way without a change to the code.

**Independent Test**: Add a boss with three jobs to a raid with an empty list, turn it on, and fill a night from it.

**Acceptance Scenarios**:

1. **Given** any raid, **When** an officer first opens its list, **Then** it is empty and off.
2. **Given** an empty list, **When** an officer adds a job, **Then** they need only a boss, a name and what the job needs.
3. **Given** a changed job list, **When** it is saved, **Then** nights that already have jobs keep the jobs they had until an officer asks to use the new list.
4. **Given** a raid whose jobs are turned off, **When** a night is made for it, **Then** officers and raiders see nothing new.

---

### User Story 6 - Share the jobs (Priority: P2)

An officer posts the rosters to Discord and the jobs go with them. They can also copy the jobs as plain text for raid chat.

**Independent Test**: Post a test night's rosters with jobs, change a job and post again. Discord shows the rosters and the new jobs, once each.

**Acceptance Scenarios**:

1. **Given** saved jobs, **When** an officer selects **Copy jobs**, **Then** they get short lines for the whole raid or one boss, in boss order.
2. **Given** saved jobs, **When** an officer posts the rosters, **Then** the preview and the post hold the jobs too, and nobody is pinged.
3. **Given** jobs that changed after posting, **When** an officer opens the page, **Then** it says the post is out of date, and posting again updates it.
4. **Given** a night without jobs, **When** the rosters are posted, **Then** the post is the same as today.

---

### User Story 7 - Keep the same job on Thursday (Priority: P3)

People who interrupted on Tuesday are picked for the same job on Thursday if they are in the same raid.

**Independent Test**: Save jobs on a Tuesday, fill the matching Thursday raid and compare.

**Acceptance Scenarios**:

1. **Given** a job someone had in the same raid's last night, **When** the next night is filled, **Then** they get it again if they are there and can still do it.

### Edge Cases

- A person's class is unknown: they are never picked by the tool, but an officer can choose them.
- A spot is still open for a pug: jobs that need that pug stay open. Once the pug is added to the roster, **Fill jobs** covers them.
- The roster has unsaved changes: **Fill jobs** is off until they are saved or discarded.
- A finished night: its jobs can be read but not changed.
- A job is removed from the list: nights that already use it keep it.
- An alt is in the raid: the alt's class counts, not the main's.
- The jobs are too long for Discord: the rosters are still posted, and the page says to share the link for the jobs.
- The guild's list says a class can do something it can't: officers can pick anyone, and the ability list is data that can be corrected.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST be able to turn jobs on or off for each kind of raid. All are off to begin with.
- **FR-002**: The tool MUST only suggest people who are on that raid's saved roster and whose class, spec and role can do the job.
- **FR-003**: If the jobs on a boss can all be filled with one job per person, the tool MUST find such an answer.
- **FR-004**: Among people who can do a job, the tool MUST prefer those the job list names first, then whoever has fewer jobs that night.
- **FR-005**: Every open job, second job on the same boss and unusual pick MUST be pointed out in words.
- **FR-006**: Filling MUST NOT change a job that already has someone. Only an officer can clear or replace them.
- **FR-007**: Nothing is saved until an officer saves it, and each save MUST be in the activity log.
- **FR-008**: Jobs MUST be visible on the raid night's page to anyone with the link, without an account.
- **FR-009**: A job MUST hold a boss or "the whole raid", a name, what it needs and how many people. It can also hold a raid mark, a short instruction, and whether the people take turns in order.
- **FR-010**: Bosses, jobs and abilities MUST be data. An officer MUST be able to set up a new raid's jobs on the site.
- **FR-011**: A night MUST keep its own copy of its jobs, so later changes to a list don't rewrite past nights.
- **FR-012**: Saved jobs MUST identify the raid, boss, mark, order and character, so the in-game addon can show them later.
- **FR-013**: If jobs can't be loaded, the rosters MUST still be shown.
- **FR-014**: The tool MUST NOT come with jobs for any raid. Every list starts empty.

## Success Criteria *(mandatory)*

- **SC-001**: An officer fills, checks and saves the jobs of a 20-person raid in under 2 minutes.
- **SC-002**: In three real raids, officers change no more than one in five suggested jobs.
- **SC-003**: A raider finds their own jobs in under 15 seconds on a phone.
- **SC-004**: An officer sets up a new boss with five jobs in under 5 minutes, without help or a code change.
- **SC-005**: Raids with jobs turned off look exactly as they do today.
- **SC-006**: The feature adds no noticeable monthly cost.

## Shep's answers (2026-12-27)

1. **Starter lists**: none. Build the framework only, because the current raids don't need assignments.
2. **Where raiders read their jobs**: the raid page first. Discord later, possibly in the same press that posts the rosters.
3. **Same job on Thursday as on Tuesday**: yes.
4. **Who checks the game facts**: Shep is asking an officer. Without starter lists, only [who can do what](./research.md#who-can-do-what) needs the check.

## Assumptions

- Any officer can fill jobs and change job lists, as with everything else on the site.
- Picking by class, spec and role is enough. The tool doesn't know talents, gear or skill.
- Boss maps, positions on a map, timed cooldown plans and strategy guides are out of scope. They are a large part of what makes oxm.gg complicated.
- Showing jobs in the game belongs to the addon, roadmap item 004.
