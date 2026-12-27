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

1. **Given** saved rosters, **When** an officer posts them, **Then** a picture shows each raid with its time, groups, names in class colors, spec icons and open pug spots, and the post links to the raid page.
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

4. **Given** a posted roster, **When** it is 2 hours, 1 hour or 15 minutes before the raid, **Then** the post is brought up to date by itself, with the reserves read again.

### Edge Cases

- The signup is in a normal channel: the rosters are posted in that channel.
- The night has no signup: the rosters open their own forum thread, or go in the webhook's channel.
- The signup is somewhere the webhook can't reach: nothing is posted, and the page says why.
- Two officers press the button together: one post is made.
- Discord does not confirm a new post: the page says to look before trying again.
- A name is too long for its spot: it is cut with three dots.
- Someone reserved, but their character isn't matched to their signup: the preview warns the officer before posting.
- A spec icon can't be loaded: the first letter of the spec stands in for it.

## Requirements *(mandatory)*

- **FR-001**: Only officers can post, and only by pressing the button after a preview. An earlier post also updates itself (FR-014).
- **FR-002**: A post never pings anyone and arrives without a sound or pop-up.
- **FR-003**: If the night changed since the preview, nothing is posted until the officer has seen the change.
- **FR-004**: Each post and update is in the activity log.
- **FR-005**: The webhook's address is only stored in Azure and never sent to a browser, a log or the repository.
- **FR-006**: Officers' notes and what people reserved are not in the post.
- **FR-007**: A finished night can't be posted or updated.

- **FR-008**: The rosters are one picture in the guild's look. Shep chose this on 2026-12-27 from three layouts, after finding the first post hard to read. Every group of the raid's size is shown, also when it is empty, so everyone sees how many people are still needed.
- **FR-009**: The preview is the same picture that is posted.
- **FR-010**: The picture carries the rosters in words for screen readers.
- **FR-011**: The post links to each softres.it sheet of the night and to the raid page. Shep asked for this on 2026-12-27.
- **FR-012**: A red X marks each person who had no soft reserves on their raid's sheet when the rosters were posted. Nobody is marked if the raid has no sheet or it was never read. Shep asked for this on 2026-12-27.
- **FR-013**: The post says when it was last updated.
- **FR-014**: A post updates itself 2 hours, 1 hour and 15 minutes before the raid, if anything it shows has changed. This never makes a first post or brings back a deleted one. Shep asked for this on 2026-12-27, as long as it costs nothing.

## Success Criteria *(mandatory)*

- **SC-001**: An officer can post saved rosters in under 30 seconds.
- **SC-002**: However often rosters are updated, a night has one roster post, and one for its boss jobs (005) if it has any.

## Assumptions

- One webhook is enough, because the guild's signups go to one forum.
- Setting it up once in Azure is fine, as with the Raid-Helper key.
