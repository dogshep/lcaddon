# Feature Specification: Roster Posting

**Feature Branch**: `007-roster-posting`

**Created**: 2026-12-27

**Status**: Design approved by Shep in the project chat on 2026-12-27

**Input**: User description: "We want to be able to post the rosters once they're saved and ready to publish." and "It should not ping the people in the roster."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Post the rosters (Priority: P1)

An officer has saved the rosters. They press **Post rosters to Discord**, check the preview and post. Raiders see the rosters under the signup they already follow.

**Independent Test**: Post a test night's rosters and find them in that night's thread.

**Acceptance Scenarios**:

1. **Given** saved rosters, **When** an officer posts them, **Then** each raid is shown with its time, groups, names with spec icons and open pug spots, plus the link to the raid page.
2. **Given** rosters that are only saved, **When** nobody presses the button, **Then** nothing is posted.
3. **Given** unsaved changes, **When** an officer looks at the button, **Then** it is off until they save or discard.
4. **Given** rosters that are not locked, **When** they are posted, **Then** the post says they may still change.
5. **Given** a name that looks like a mention or a link, **When** it is posted, **Then** it is plain text and nobody is pinged.

---

### User Story 2 - Update the post (Priority: P1)

The rosters change after posting. The page says so, and one button updates the same post.

**Independent Test**: Post, move someone, save and update. Discord still has one post, with the new rosters.

**Acceptance Scenarios**:

1. **Given** a posted roster, **When** it changes, **Then** officers see that the post is out of date.
2. **Given** a posted roster, **When** an officer posts again, **Then** the same post changes.
3. **Given** someone deleted the post in Discord, **When** an officer posts again, **Then** a new one is made.

### Edge Cases

- The signup is in a normal channel: the rosters are posted in that channel.
- The night has no signup: the rosters open their own forum thread, or go in the webhook's channel.
- The signup is somewhere the webhook can't reach: nothing is posted, and the page says why.
- Two officers press the button together: one post is made.
- Discord does not confirm a new post: the page says to look before trying again.
- The rosters are too long for one post: icons are left out. If that is not enough, nothing is posted and the page says to share the link.

- Discord does not allow the icons: the page says which permission to turn on.

## Requirements *(mandatory)*

- **FR-001**: Only officers can post, and only by pressing the button after a preview.
- **FR-002**: A post never pings anyone and arrives without a sound or pop-up.
- **FR-003**: If the night changed since the preview, nothing is posted until the officer has seen the change.
- **FR-004**: Each post and update is in the activity log.
- **FR-005**: The webhook's address is only stored in Azure and never sent to a browser, a log or the repository.
- **FR-006**: Officers' notes and loot reserves are not in the post.
- **FR-007**: A finished night can't be posted or updated.

- **FR-008**: Specs are shown as icons, groups stand two by two, and empty groups are left out. Shep asked for this on 2026-12-27 after the first real post.

## Success Criteria *(mandatory)*

- **SC-001**: An officer can post saved rosters in under 30 seconds.
- **SC-002**: However often rosters are updated, a night has one roster post.

## Assumptions

- One webhook is enough, because the guild's signups go to one forum.
- Setting it up once in Azure is fine, as with the Raid-Helper key.
