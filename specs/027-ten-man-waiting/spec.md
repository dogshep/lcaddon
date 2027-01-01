# Feature Specification: Who Has No 10-Player Spot This Week

**Feature Branch**: `claude/project-thread-m5lkun`

**Created**: 2027-01-01

**Status**: Approved by Shep on 2027-01-01. Built

**Input**: Shep: "Along with the 10 man splits idea, I want to see a list of people who are not in a 10 man but signed up for them. The idea is to see how many people we have signed up for 10 mans but not in a roster."

## What is wrong today

**Not in a raid** covers one night. With two or three 10-player nights in a week, an officer has to open each night and compare names by hand to know who still has no run.

## User Scenario (Priority: P1)

An officer opens the **Signups** list of any 10-player night and sees, under **Missing**, a closed line such as "No 10-player spot this week: 5". Opening it shows the tank, healer and damage counts and each person with the nights they signed up for. That is enough to tell whether another 10-player raid could be filled.

**Independent Test**: Make two 10-player nights in one week, sign 14 people up across them and save rosters holding 10 of them. Both nights list the same 4 people.

## Requirements

- **FR-001**: The list MUST cover every 10-player night of the night's raid week, whichever raid it is. 20 and 40-player nights MUST NOT count.
- **FR-002**: A person MUST be listed when they signed up as Going or Late for at least one of those nights and no character of theirs has a spot in any of them. Each person counts once.
- **FR-003**: A spot means a place in saved rosters, or having raided once a night is finished. Rosters not saved yet don't count.
- **FR-004**: People signed up only as Tentative or Bench MUST be listed apart and left out of the number. Absence is not listed.
- **FR-005**: Each row MUST show the name, class, role and the nights signed up for.
- **FR-006**: The line MUST say how many of the week's 10-player nights have rosters, so a large number before any split doesn't alarm.
- **FR-007**: Only officers MUST get the list. Nothing changes for raiders or reviewers.
- **FR-008**: Nothing new is saved and no other site is read. The list uses the signups the planner last read.
- **FR-009**: For each evening of the week still to come, the list MUST say whether the people with no spot
  could fill one more 10-player raid: 10 people coming (Going or Late) that evening, with 2 tanks, 2
  healers and no third healer in a damage spot. **Can also play** counts, and names who would switch.
  Tentative people are only mentioned. Anyone set to sit out that evening is left out. When the answer is
  yes, the **Signups** tab MUST show **+1 raid**. Shep approved this from a picture on 2027-01-01.
- **FR-010**: The answer MUST wait until every 10-player night still to come has saved rosters.

## Edge Cases

- **No 10-player spot for anyone to miss**: the line says "Everyone signed up for a 10-player raid has a spot".
- **A night with only loot recorded**: ignored.
- **A night whose signups were never read**: its people are missing from the list until someone opens that night.
- **The same person added by hand on one night and through Raid-Helper on another**: joined by name, as attendance does.

## Out of scope

Lists across several weeks, messages that tag people, and moving anyone into a raid from this list.
