# Feature Specification: More People in 10-Player Raids

**Feature Branch**: `claude/project-thread-llu6i7`

**Created**: 2026-12-30

**Status**: Approved by Shep on 2026-12-30. Built

**Input**: Shep: "We often have people sign up for multiple 10 mans and some people can only go to one specific date. We want to prioritize people who can only go to a single raid vs people who can go to others, to get as many people into raids as possible."

**How it was read**: signing up for only one of the week's 10-player nights means that is the only night someone can go. Nobody has to say it anywhere else.

## What is wrong today

- Each night is split on its own. When there are more people than spots, whoever signed up first gets one, even if they could go on Monday and the person left out could not.
- People leave Monday's split only once Sunday is finished, which is after the raid. Until then Monday can be planned with people who will already have used their run.

A trial with made-up signups: 200 weeks, each with two 10-player nights and 20 people (6 only Sunday, 4 only Monday, 10 both). All 20 could raid. Today's split placed 17.7 on average and left out 2.3 people a week who could only come on Sunday. All 20 got a spot in only 8 of the 200 weeks.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A split that looks at the whole week (Priority: P1)

An officer selects **Split into raids** on Sunday, as today. The planner also looks at the week's other nights for the same raid and keeps Sunday's spots for the people who need Sunday.

**Independent Test**: Make the 20 people above, split and save Sunday, then split Monday. Everyone has one spot, and each raid has 2 tanks and 2 healers.

**Acceptance Scenarios**:

1. **Given** more people than spots on Sunday, **When** it is split, **Then** someone who can also go on Monday gives up their spot to someone who can't, if Monday has room for them.
2. **Given** Monday has no room, **When** Sunday is split, **Then** the person who signed up for fewer nights goes first, then the usual order: mains, then Going before Late, then who signed up first. As today, someone who is Tentative only gets a spot nobody else needs. (Changed 2027-01-01, Shep: "Prio should be coming > tentative > late". Mains still go first, then Going, Tentative, Late, and only then who signed up for fewer nights.)
3. **Given** a raid would miss a tank or healer, **When** nights are split, **Then** the nights share the tanks and healers there are, even if a damage dealer who can only come that night sits out. A balanced raid comes first.
4. **Given** Sunday's rosters are saved, **When** Monday is split, **Then** the characters in them are left out, without waiting for Sunday to be finished.
5. **Given** a person is pinned on this night, **When** it is split, **Then** they stay, whatever else they signed up for.
6. **Given** enough people for both nights but not enough to fill them, **When** Sunday is split, **Then** both nights end up with about the same number of open spots, as the 20-player raids do.
7. **Given** 10 people or fewer who can all come on Sunday, **When** it is split, **Then** they fill Sunday, and Monday isn't kept alive for them. Splitting Monday then says that everyone fits on Sunday.

---

### User Story 2 - See why someone was left out (Priority: P1)

Under **Not in a raid**, a small tag tells officers who has another chance.

**Acceptance Scenarios**:

1. **Given** someone who also signed up for Monday, **When** an officer looks at **Not in a raid** on Sunday, **Then** their row says "Also Mon". If they are in Monday's saved rosters, it says "In Mon's raid".
2. **Given** an officer puts a character in both nights by hand, **When** the page shows the rosters, **Then** the line under the title says who is in both, because a character gets one run a week. It doesn't stop the officer.
3. **Given** a raider's page, **When** it loads, **Then** nothing on it has changed.

### Edge Cases

- **Another character on another night**: someone who signs up with a different class each night can raid on both. Their second run only takes a spot nobody else needs. The same goes for alts.
- **Tentative, Bench or Absence on Monday**: this doesn't count as being able to go on Monday.
- **Monday's signup isn't posted yet**: nobody can be counted on for Monday, so Sunday splits as today. Post the week's signups before splitting the first one.
- **Someone signs up or cancels after Sunday is saved**: nothing moves by itself. **Split again** works it out with the new signups.
- **Raid-Helper is down**: the last signups it could read are used.
- **Two raids on one night, or three or more nights**: both work the same way.
- **People added by hand** count as able to go on each night they were added to.

## Requirements *(mandatory)*

- **FR-001**: A split MUST count the week's other nights for the same raid that are separate runs. Tuesday and Thursday are one run and MUST split as they do today.
- **FR-002**: The order MUST be: pins and saved rosters, then enough tanks and healers on each night, then the most people with a spot, then people with fewer nights, then the usual order.
- **FR-003**: Nobody MUST get a second run while someone who could take that spot has none.
- **FR-004**: Splitting one night MUST NOT change another night's rosters.
- **FR-005**: The tags and the warning MUST only be sent to officers.
- **FR-006**: There MUST be no new button, setting or question for raiders.
- **FR-007**: The rule MUST work for any raid with separate nights in one week, not only Barrow Deeps.

- **FR-008** (added 2026-12-30): A split MUST NOT put more than two healers in a 10-player raid, unless the extra ones can also play damage. Shep: "10 man should never have more than 2 healers unless a healer can also do dps as an alt spec". Officers mark that under **Can also play**, and the raid's card then offers to switch the spare healer to damage. An officer can still pin or drag in any healer. The limit is the most healers set for that raid. 20-player raids and Onyxia have no such limit.

- **FR-009** (added 2027-01-01): People who got no 10-player spot the raid week before MUST go first among mains, or alts, who gave the same answer, ahead of people with fewer nights and earlier signups. Only Going and Late count as having wanted one, and only nights with rosters in the planner count. Tank and healer spots are filled as before. Shep: "we want to make sure people who didn't get a 10 man the week before get one in the next week".

## Success Criteria *(mandatory)*

- **SC-001**: In the 200 trial weeks, everyone who can have a spot with 2 tanks and 2 healers in each raid gets one. A third healer who can only come one night has none.
- **SC-002**: Splitting takes one press per night, as today.
- **SC-003**: Tuesday and Thursday splits give exactly the same result as before.

## Out of scope

Moving people between nights automatically, one page for the whole week, messages to raiders, and people telling the planner which nights they prefer.
