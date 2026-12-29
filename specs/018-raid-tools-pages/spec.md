# Feature Specification: Tidier Raid Tools and Settings

**Feature Branch**: `018-raid-tools-pages`

**Created**: 2026-12-28

**Status**: Approved by Shep on 2026-12-28. Built.

**Input**: Shep, after [016](../016-still-raid-page/spec.md): "This looks good! What's next on cleanup". On 2026-12-28 Shep chose "Raid tools page and Settings". See [the mockup](https://claude.ai/artifact/H6U7GDW48aurSGTtDUxD6r).

## What is wrong today

- On **Raid tools**, the raid nights are below the whole form for planning a new one. On a phone they start below the first screen.
- The links to the other tools are only on **Raid tools**, so going from Loot to Attendance takes two steps.
- **Settings** is about 3 screens long on a computer and 4 on a phone. It mixes raid numbers, the home page, Discord, the Google Sheet and officers.
- Saving one part of Settings can clear what was typed in another part.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open tonight's raid first (Priority: P1)

An officer opens the raid tools and sees the next raid night at the top.

**Independent Test**: With several nights planned, open the page at 1300 by 900 and at 390 by 800. The next night shows without scrolling.

**Acceptance Scenarios**:

1. **Given** planned nights, **When** an officer opens the page, **Then** **Coming up** lists them with the soonest first, and the next one is marked. A night stays there until six hours after its start, as on the home page. Older nights nobody finished are under **Not finished yet**.
2. **Given** finished nights, **When** the page opens, **Then** the newest five show under **Finished**, and **Show older nights** shows the rest.
3. **Given** a computer, **When** the page opens, **Then** **Plan a raid night** is beside the list.
4. **Given** a phone, **When** the page opens, **Then** **Nights** and **Plan a night** are tabs, and going between them keeps what was typed.
5. **Given** an officer who still uses the shared link, **When** the page opens, **Then** one line offers their own link. It opens the same short form as today.

---

### User Story 2 - Go from any tool to any other (Priority: P1)

The same menu is at the top of every officer page: Raid nights, Weekly raids, Loot, Attendance, Job lists, Activity and Settings.

**Acceptance Scenarios**:

1. **Given** an officer on any of these pages, **When** they look at the top, **Then** the menu is in the same place and the open page is marked.
2. **Given** a phone, **When** they select **Menu** beside the title, **Then** the same list opens over the page and moves nothing.
3. **Given** a raider on **Loot**, **When** it opens, **Then** they see no menu, as today.

---

### User Story 3 - Find a setting without scrolling through all of them (Priority: P1)

**Settings** has four tabs: **Raids**, **Home page**, **Discord & Sheet** and **Officers**.

**Acceptance Scenarios**:

1. **Given** Settings, **When** an officer opens a tab, **Then** only that part shows, and the tabs stay where they are.
2. **Given** something typed but not saved, **When** they change tabs or save another part, **Then** it is still there.
3. **Given** a link to a tab, such as the one to Officers, **When** it is opened, **Then** that tab shows.

### Edge Cases

- No nights yet: the list says so, and planning is still beside it or one tab away.
- Someone without an officer link sees the same short message as today.
- The raid night page keeps its own title line and **More** menu.

## Requirements *(mandatory)*

- **FR-001**: Nothing officers can do on these pages today may be removed.
- **FR-002**: Every address that works today MUST keep working, including `/raids` and `/settings#officers`.
- **FR-003**: Raiders MUST NOT see any change. Their pages are the home page, a raid night, **Loot** and **Help**.
- **FR-004**: The pages MUST work with a keyboard and a screen reader. Buttons stay at least 44 pixels high on a touch screen.

## Success Criteria *(mandatory)*

- **SC-001**: The next raid night shows without scrolling on a computer and a phone.
- **SC-002**: Every tab of Settings fits in about one screen on a computer with the usual settings.
- **SC-003**: The feature adds no cost and stores nothing new.
