# Feature Specification: Discord Login for Officers

**Created**: 2026-12-31

**Status**: Waiting for Shep's approval

**Input**: Shep, 2026-12-31: "I also want to start planning discord login for officers."

## The idea

Officers press **Sign in with Discord** and they are in, on any phone or computer. Today they have to keep a secret link and copy it to each device, and whoever gets hold of that link is an officer.

An officer connects their Discord once, while using their own link. After that the link is only a backup, and they can turn it off. Raiders and pugs see no change and never sign in.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Connect my Discord (Priority: P1)

An officer opens Settings with their own link, presses **Connect Discord** and approves it on Discord's page.

**Why this priority**: It tells the tool which Discord account belongs to which officer. Nothing else works without it.

**Independent Test**: Connect an account and check that the officer list says so, and that the link still works.

**Acceptance Scenarios**:

1. **Given** an officer using their own link, **When** they connect Discord, **Then** the officer list shows **Discord connected** beside their name.
2. **Given** a Discord account that is connected to one officer, **When** another officer tries to connect it, **Then** the tool refuses and says why.
3. **Given** an officer who already connected an account, **When** someone uses their link to connect another one, **Then** the tool refuses until the first is disconnected.
4. **Given** someone using the shared link, **When** they open Settings, **Then** they are asked to get their own link first.

---

### User Story 2 - Sign in on any device (Priority: P1)

An officer opens Raid tools on a new phone, presses **Sign in with Discord** and is in.

**Why this priority**: This is what Shep asked for.

**Independent Test**: Sign in from a browser that never had an officer link, make a change and find it in Activity under the right name.

**Acceptance Scenarios**:

1. **Given** a connected officer on a new device, **When** they sign in with Discord, **Then** they are back on the page they came from, with everything their link gave them.
2. **Given** someone who is not a connected officer, **When** they sign in, **Then** they get no access, and are told to ask an officer or to open their own link and connect it.
3. **Given** someone presses **Cancel** on Discord's page, **When** they return, **Then** they are told they are not signed in and can try again.
4. **Given** a signed-in officer, **When** they come back within 90 days, **Then** they are still signed in.
5. **Given** a signed-in officer on a borrowed computer, **When** they press **Sign out**, **Then** that browser has no officer access.

---

### User Story 3 - Take access away (Priority: P1)

An officer leaves or loses a phone. Another officer removes them or resets their access.

**Why this priority**: A login that stays open after someone is removed is worse than a link.

**Independent Test**: Sign in as one officer on two browsers, remove them from a third and check that both stop working.

**Acceptance Scenarios**:

1. **Given** an officer signed in on several devices, **When** they are removed, **Then** all of those devices lose access at once.
2. **Given** a leaked link or lost phone, **When** any officer presses **Reset access**, **Then** the old link, the Discord connection and every signed-in device stop working, and a new link is shown to send on.
3. **Given** an officer resets their own access, **When** it is done, **Then** the browser they used stays in with the new link.

---

### User Story 4 - Turn off my link (Priority: P2)

An officer who signs in with Discord turns off their link, so there is nothing left to leak.

**Independent Test**: Turn the link off and check that it stops working while the Discord login still works.

**Acceptance Scenarios**:

1. **Given** an officer signed in with Discord, **When** they press **Turn off my link**, **Then** the link stops working and they stay signed in.
2. **Given** an officer using their link, **When** they look for that button, **Then** it asks them to sign in with Discord first, so nobody locks themselves out.
3. **Given** the link is off and they lose their Discord account, **When** another officer presses **Reset access**, **Then** they get a new link.

### Edge Cases

- Discord is down. Officers who are signed in stay in, and links still work.
- Discord opens its app on a phone and returns in another browser. The sign-in can't finish there, so the page says to start again in that browser.
- The setup in Azure is not done. No Discord button is shown, and links work as today.
- An officer leaves the Discord server. They keep access until an officer removes them, as today.
- Every link and login is lost. A new `OFFICER_KEY` in Azure still lets Shep back in.

## Requirements *(mandatory)*

- **FR-001**: Raiders and pugs MUST NOT need to sign in for anything, and MUST NOT see a sign-in button on raid pages.
- **FR-002**: Only a Discord account that an officer connected from their own link MUST get officer access.
- **FR-003**: One Discord account MUST belong to at most one officer, and one officer to at most one account.
- **FR-004**: Officer links MUST keep working at release. An officer's link is turned off only by that officer, or replaced by a reset.
- **FR-005**: Signing in MUST ask Discord only for who the person is. It MUST NOT ask for their email, servers or messages, or be able to post.
- **FR-006**: The tool MUST NOT save the Discord ID, name or access token. It saves a one-way code of the ID, as it does for signups.
- **FR-007**: A sign-in MUST end after 90 days without use, on **Sign out**, on **Reset access** and when the officer is removed.
- **FR-008**: A signed-in browser MUST NOT be able to copy its sign-in as an officer link.
- **FR-009**: The activity log MUST record connecting, disconnecting, resetting and turning off a link. It does not record each sign-in.
- **FR-010**: The feature MUST add no monthly cost.

## Success Criteria *(mandatory)*

- **SC-001**: A connected officer gets in on a new device in under 30 seconds.
- **SC-002**: No officer loses access when this goes live.
- **SC-003**: Raiders notice nothing.
- **SC-004**: Removing an officer ends their access everywhere with one press.

## Assumptions

- All officers keep the same rights.
- New officers are added as today: an officer adds their name and sends the link, and they connect Discord from it.
- Shep creates a free Discord application once. It is not a bot and does not join the server.

## Decision for Shep

**Who gets in?** This plan uses the officer list in Settings. The other way is to let in everyone with a certain role in the guild's Discord. Then nobody has to be added by hand, but anyone who can hand out that role can make officers, Discord also asks each officer to share their server profile, and the tool has to ask Discord again regularly to notice when a role is taken away. The list is simpler and keeps working when Discord is down.
