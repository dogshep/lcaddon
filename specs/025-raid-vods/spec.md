# Feature Specification: Raid VODs

**Feature Branch**: `claude/project-thread-rrf62r`

**Created**: 2026-12-30

**Status**: Approved by Shep on 2026-12-30. Built

**Input**: Shep wants to add YouTube links to raids so people can link their VODs to the raids. Only officers would see them. This came through another project, so it is retold here and not quoted. Asked who may add links, raiders or only officers, Shep said: "Only officers".

## What is wrong today

A raider's recording of a raid is a link somewhere in Discord. When an officer wants to look at a wipe, they have to search for it and work out whose view it is.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Officers keep a raid's VODs with the raid (Priority: P1)

An officer opens **More > VODs** on the raid page, picks whose VOD it is, pastes the YouTube link and saves it.

**Independent Test**: Add two VODs to a finished night, open both, and remove one. Then open the page without an officer link and find no trace of them.

**Acceptance Scenarios**:

1. **Given** a raid night, **When** an officer adds a YouTube link for a person, **Then** it is listed under that person's name with their raid, class and spec.
2. **Given** a night with two VODs, **When** an officer opens **More**, **Then** the item says **VODs (2)**.
3. **Given** a listed VOD, **When** an officer selects it, **Then** it opens on YouTube in a new tab.
4. **Given** someone recorded the raid in two parts, **When** both links are added, **Then** both are listed under their name.
5. **Given** a wrong link, **When** an officer selects **Remove**, **Then** it is gone from the raid. The video on YouTube stays as it is.
6. **Given** a link to anything but a YouTube video, **When** an officer saves it, **Then** the page says which links work, and saves nothing.
7. **Given** someone without an officer link, **When** they open the raid page or read what the site sends to it, **Then** there are no VODs, no names of who recorded, and no count.

### Edge Cases

- The video is private on YouTube: officers can't watch it. The form asks for **Unlisted**.
- The video was deleted on YouTube: the link stays until an officer removes it. The site doesn't check.
- The person wasn't signed up, such as a pug who filled in: an officer types a name.
- The person cancels or is taken off the signup later: their VOD keeps the name it was saved with.
- Two officers add a link at the same time: both are kept.
- The same video twice on one night: it is listed once.
- VODs often come days later: they can be added to a finished night without reopening it.
- The night is deleted: its VODs go with it.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST be able to add, open and remove VODs on any raid night, also a finished one.
- **FR-002**: Only officers may receive VODs, who recorded them, or how many there are. This includes the raid page, the home page, the Google Sheet, Discord posts and the addon copy.
- **FR-003**: Only links to one YouTube video are accepted: `youtube.com/watch`, `youtu.be`, `youtube.com/live` and `youtube.com/shorts`. The site MUST build the link it shows from the video's id and never show what was pasted.
- **FR-004**: Each VOD MUST have a name: someone on the night, or one an officer typed.
- **FR-005**: Adding and removing MUST be in the activity log, without the link.
- **FR-006**: The form MUST say that **Unlisted** works and **Private** doesn't.
- **FR-007**: Nothing already on the raid page may move.
- **FR-008**: Only officers may add or remove VODs. Raiders send their link to an officer, such as in Discord.

## Success Criteria *(mandatory)*

- **SC-001**: From the raid page, an officer opens any raider's VOD in three presses.
- **SC-002**: The feature adds no cost and needs no YouTube key.

## Limits to know about

"Only officers" is about this site. YouTube lets anyone who has an **Unlisted** link watch and share it, and shows **Public** videos to everyone ([YouTube Help](https://support.google.com/youtube/answer/157177?hl=en&co=GENIE.Platform%3DDesktop), read 2026-12-30).

## Not included

- Raiders adding their own links.
- Playing videos on the raid page, or showing their titles and pictures. That would load YouTube on the page.
- Twitch or other sites, playlists, and uploading video files.
- Links that jump to a boss, comments on VODs, or matching them to Warcraft Logs.
- One page with all nights' VODs. It can come later if opening each raid is too slow.
- VODs on loot-only records, which have no raid page.
