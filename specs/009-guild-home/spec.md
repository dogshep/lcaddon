# Feature Specification: Guild Home Page

**Feature Branch**: `009-guild-home`

**Created**: 2026-12-27

**Status**: Approved by Shep on 2026-12-27

**Input**: User description: "14 - yes. 100%. The goal will be moving the raid tooling behind a general Last Call home page that has links to our warcraft logs, upcoming raids, discord, etc". Number 14 asked whether the home page should list upcoming raid nights, which anyone with the site's address could then see. Later the same day: "Add a note about whispering an Officer in game for a Discord invite, and if they're currently in a PUG run by us to ask the raid leader", and "I'd love to had a trophy case of sorts where we have a list of our accomplishments for speed runs throughout classic, sod, and forever".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See what the guild is raiding (Priority: P1)

Anyone opens the site and sees Last Call's name and logo and the next raids. Today they are told to find a link in Discord.

**Why this priority**: This is what Shep said yes to, and it is the reason for a raider to visit.

**Independent Test**: Plan a night, open the site's address without an officer link and find the night, its time and its raid page.

**Acceptance Scenarios**:

1. **Given** two planned nights, **When** anyone opens the home page, **Then** both are listed, soonest first, with title, day and Eastern time.
2. **Given** a listed night, **When** a raider selects its title, **Then** its raid page opens.
3. **Given** a night with a Raid-Helper signup and a softres.it sheet, **When** a raider looks at it on the home page, **Then** **Sign up** and **Reserve loot** open them.
4. **Given** a night that is finished, or that started more than six hours ago, **When** anyone opens the home page, **Then** it is not listed.
5. **Given** no planned nights, **When** anyone opens the home page, **Then** it says that new raids will be listed there.

---

### User Story 2 - Find the guild's other places (Priority: P1)

Anyone finds Warcraft Logs and whatever else the guild uses from one page, and learns how to get into its Discord. Officers choose the links themselves.

**Why this priority**: Shep asked for Discord and Warcraft Logs by name, and "etc" means the list will grow.

**Independent Test**: Add a link in Settings, then find it on the home page in a browser without an officer link.

**Acceptance Scenarios**:

1. **Given** an officer in Settings, **When** they add a name and an address and save, **Then** the link is on the home page for everyone.
2. **Given** several links, **When** an officer moves, changes or removes one, **Then** the home page follows.
3. **Given** an address that is not a normal web link, **When** an officer saves it, **Then** the tool refuses and says what it needs.
4. **Given** no links have been added, **When** anyone opens the home page, **Then** it still shows the raids, **Loot** and **How to join**, with no empty space where links would be.
5. **Given** someone who is not in the Discord, **When** they read the home page, **Then** it tells them to whisper an officer in the game for an invite, or to ask the raid leader if they are in a pug the guild is running.

---

### User Story 3 - Officers keep working as before (Priority: P1)

The raid tools move to their own page. An officer who opens their link still lands on them, and raiders are not shown them.

**Why this priority**: The move must not cost an officer time on raid night.

**Independent Test**: Open an officer link and check that the list of raid nights appears at once. Open the home page in the same browser and go back through **Raid tools**.

**Acceptance Scenarios**:

1. **Given** an officer link, **When** it is opened, **Then** the raid tools open, not the home page.
2. **Given** a browser that has opened an officer link, **When** it shows the home page, **Then** there is a **Raid tools** link.
3. **Given** a browser that has not, **When** it shows the home page, **Then** there is no such link.
4. **Given** a raid page link already posted in Discord, **When** anyone opens it, **Then** it works as before.
5. **Given** an officer on any officer page, **When** they select **All raid nights**, **Then** the raid tools open.

---

### User Story 4 - Show off the guild's speed runs (Priority: P2)

Anyone sees a trophy case on the home page with Last Call's speed runs in every version of the game it has raided: Forever, Season of Discovery, and Classic through Mists of Pandaria. Officers fill it.

**Why this priority**: Shep would love it, but the page is useful to raiders before it is filled.

**Independent Test**: Add runs from three games in Settings, then find them on the home page in a browser without an officer link.

**Acceptance Scenarios**:

1. **Given** runs from several games, **When** anyone opens the home page, **Then** they are grouped by game, with each Classic expansion as its own group, and each run is shown with what was done, the time, and the month and log link if the officer gave them.
2. **Given** an officer in Settings, **When** they add, change, reorder or remove a run and save, **Then** the home page follows.
3. **Given** no runs from one game, **When** anyone opens the home page, **Then** that game's heading is not shown. With no runs at all, there is no trophy case.
4. **Given** an accomplishment without a time, such as a ranking, **When** an officer adds it, **Then** its result can be short text instead.

### Edge Cases

- The list of raids cannot be loaded. The page says so, and **Loot** and **How to join** still work.
- A test night is planned. It is listed like any other, so officers delete test nights when they are done.
- A night has several raids with different softres.it sheets. Each sheet gets its own link, named after its raid.
- An officer link that no longer works opens the raid tools, which explain what to do, as today.
- Two officers change the links at once. The second is told to reload, as with other settings.

## Requirements *(mandatory)*

### Functional Requirements

**Home page**

- **FR-001**: The site's address MUST open a page for the whole guild, without a login or an officer link.
- **FR-002**: The page MUST list every planned night that is not finished and started less than six hours ago, soonest first.
- **FR-003**: Each night MUST show its title, day, Eastern time and how many people signed up (added at Shep's ask on 2026-12-30), counted as on its raid page, and link to its raid page, its signup and its softres.it sheets when it has them.
- **FR-004**: The page MUST NOT send or show names, who signed up, notes or anything else only officers see.
- **FR-005**: The page MUST link to the loot history and the raider guide.
- **FR-006**: The page MUST say how to get a Discord invite: whisper an officer in the game, or ask the raid leader when in a pug the guild is running.
- **FR-007**: The page MUST use the guild's logo, colors and lettering, and work on a phone.

**Links**

- **FR-008**: Any officer MUST be able to add, rename, reorder and remove up to 12 links in Settings.
- **FR-009**: Links MUST start with `https://`.
- **FR-010**: Changes to links MUST be in the activity log.
- **FR-011**: The guild's links MUST NOT be committed to this repository.

**Trophy case**

- **FR-012**: The page MUST show the guild's runs grouped by game, with Forever first, then Season of Discovery, then the Classic expansions from newest to oldest, and in the order officers choose.
- **FR-013**: Each run MUST have a game, what was done and a result. A result can be a time or a rank. More detail, the month and a link to the log are optional.
- **FR-014**: Any officer MUST be able to add, change, reorder and remove up to 60 runs in Settings. Changes MUST be in the activity log.

**Raid tools**

- **FR-015**: What is on the front page today MUST move to its own page and otherwise stay the same.
- **FR-016**: An officer link MUST open the raid tools, and existing officer links and raid page links MUST keep working.
- **FR-017**: The home page MUST show **Raid tools** only in a browser that has opened an officer link. This is only for tidiness. The server still checks every officer call.

### Key Entities

- **Guild link**: a name and a web address, in the order officers choose.
- **Trophy**: a game, what was done, a result, and sometimes a month and a log link.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Someone who only has the site's address reaches the next raid's signup in two selections.
- **SC-002**: An officer adds a link in under 1 minute, without help and without a release.
- **SC-003**: No link posted before the release stops working.
- **SC-004**: An officer opening their link sees the raid nights with no added steps.

## Assumptions

- The note about Discord takes the place of a public invite link, so officers know who they let in. Search engines are asked to skip the site, as today.
- Weekly raids appear once their signup is posted, not before.
- The loot history being open to everyone is a separate change, already under way. This feature only links to it.
- Officers type the runs in. Reading them from Warcraft Logs by itself is not included, because it needs its own key and would still need someone to choose which runs count.
- Showing reports from Warcraft Logs on the page, guild news and recruiting text are not included. A link covers the logs for now.
