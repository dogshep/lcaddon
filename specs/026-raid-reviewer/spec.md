# Feature Specification: Raid Reviewer Role

**Feature Branch**: `claude/project-thread-l903m8`

**Created**: 2026-12-31

**Status**: Approved by Shep on 2026-12-31, by merging the plan. Built

**Input**: Shep: "Id like to make a new role for people who can see vods and roster, but not make any changes or have extra access other than what raid review folks would need." Then: "I want to make a table showing what each role has access to as well". Later: "Side note we will also want to add useage of peoples codes as auditable."

## What is wrong today

Only officers see VODs. To let someone review a raid, they need an officer link, which also lets them change rosters, settings and officer links.

## Who can do what

"Anyone" is a raider, a pug or whoever has a raid page's link. Only the **Reviewer** column is new. The other two describe the site as it is.

| What | Anyone | Reviewer | Officer |
| --- | --- | --- | --- |
| Home page and upcoming raids | See | See | See and edit links and trophies |
| A raid page: rosters, signups, reserves, boss jobs, loot | See, with its link | See | See and change |
| List of all raid nights, past ones too | No | See | See |
| Who actually raided a finished night | No | See | See and correct |
| VODs | No | Watch | Watch, add and remove |
| Consume results | See | See | See and add logs |
| Links to the Warcraft Logs reports | No | Open | Open and add |
| Loot history | See | See, and open the night | See, open the night and record |
| Attendance over time, missing signups | No | No | See |
| Officer notes, anchors, backup roles, pinned pairs | No | No | See and change |
| Posting to Discord, weekly raids, Google Sheet link | No | No | Yes |
| Job lists, Settings, officer links, activity log | No | No | Yes |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - An officer gives someone a reviewer link (Priority: P1)

In Settings, an officer types a name, picks **Reviewer** and sends the private link shown.

**Acceptance Scenarios**:

1. **Given** Settings, **When** an officer adds a reviewer, **Then** a private link is shown once, and the list marks them as a reviewer.
2. **Given** a listed reviewer, **When** an officer replaces or removes their link, **Then** the old link stops working.
3. **Given** either change, **Then** it is in the activity log.

### User Story 2 - A reviewer goes through a raid (Priority: P1)

A reviewer opens their link, picks a raid night, looks at the rosters and watches the VODs.

**Independent Test**: With a reviewer link, open a finished night and watch a VOD. Try every change and every officer page, and check that all are refused.

**Acceptance Scenarios**:

1. **Given** a reviewer link, **When** it is opened, **Then** it shows the list of raid nights, without **Plan a night** or the officer menu.
2. **Given** a raid night, **When** a reviewer opens it, **Then** they see the rosters, who raided and **VODs**, and no buttons that change anything.
3. **Given** a reviewer link, **When** it asks the site for anything marked "No" above or for any change, **Then** the site refuses.

### User Story 3 - Officers see when links are used (Priority: P2)

Read here as: each person's private link is their "code", and officers want to see that it was used, not only what it changed.

An officer opens **Activity** and sees the days each officer and reviewer used their link.

**Independent Test**: Use an officer link and a reviewer link twice in one day without changing anything. Activity lists each once.

**Acceptance Scenarios**:

1. **Given** a link not yet used today (Eastern), **When** it is used, **Then** Activity says that person used their link, with the time.
2. **Given** the same link used again that day, **Then** nothing is added.
3. **Given** the shared link, **Then** its use shows as **Shared link**, because nobody can be told apart.
4. **Given** a reviewer, **When** they open Activity, **Then** the site refuses.

### Edge Cases

- Reviewers don't count as officers. The last officer can't be removed, and the shared link can't be turned off, because only reviewers are left.
- A removed reviewer's browser shows what anyone sees.
- A reviewer who becomes an officer gets a new officer link. Changing a role in place is not included.
- Loot-only records have no VODs and are not in the reviewer's list.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST be able to add, replace and remove reviewer links.
- **FR-002**: A reviewer link MUST give only what the table shows. Anything not listed for reviewers is refused by the server, not only hidden on the page.
- **FR-003**: A reviewer link MUST NOT change anything or appear as a person who made a change.
- **FR-004**: Officers and raiders MUST see what they see today.
- **FR-005**: The table MUST be in the officer guide, which is also the Help page.
- **FR-006**: Reviewers need no account or Discord.

- **FR-007**: The first use of each link on each day MUST be in the activity log, under the person's name. The link itself is never recorded.
- **FR-008**: A failure to record a use MUST NOT keep anyone out.

## Success Criteria *(mandatory)*

- **SC-001**: From their link, a reviewer opens a VOD of a past raid in four presses.
- **SC-002**: No added cost.

## Limits to know about

One entry a day shows that a link was used, not who held it. A copied link used on the same day as its owner adds nothing.

## Not included

- What someone looked at or watched, and their device, place or internet address.

- Reviewers adding VODs or comments.
- A separate sign-in, or roles that officers design themselves.
