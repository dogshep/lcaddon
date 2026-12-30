# Feature Specification: Backup Tanks and Healers

**Feature Branch**: `010-backup-roles`

**Created**: 2026-12-27

**Status**: Approved by Shep on 2026-12-27

**Input**: User description: "We sometimes have people who can do alt roles (e.g. dog shep can tank even though he signs up as DPS). What's the best way to handle that?" Shep then said yes to a "can also play" setting that officers fill in once per person, with the planner suggesting who could switch when a raid is short and an officer deciding.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Remember who can tank or heal (Priority: P1)

An officer selects a person on a raid night and ticks what else they can play, such as Protection. The planner remembers it for every later night.

**Independent Test**: Tick Protection for a Fury Warrior, plan another night with the same person and find it still ticked.

**Acceptance Scenarios**:

1. **Given** a Fury Warrior, **When** an officer selects them, **Then** the bar offers Protection under "Can also play".
2. **Given** a ticked spec, **When** the person signs up for another night, **Then** it is still ticked.
3. **Given** a class that can't tank or heal, such as a Mage, **When** an officer selects them, **Then** nothing is offered.
4. **Given** someone without an officer link, **When** they open the raid page, **Then** they neither see nor receive what people can also play.

---

### User Story 2 - See who could switch (Priority: P1)

A raid is short a tank or healer. Its card lists the people who could fill in, and one button switches one of them for the night.

**Independent Test**: Split a night that is one tank short and has a backup tank. Press **Switch** and see the raid's tank count become right.

**Acceptance Scenarios**:

1. **Given** a raid with one tank that needs two and a Fury Warrior in it who can also play Protection, **When** an officer looks at the raid, **Then** it says that person could tank.
2. **Given** that suggestion, **When** the officer presses **Switch**, **Then** the person is a Protection Warrior for that night only, stays in their spot, and the raid's numbers update.
3. **Given** a raid with enough tanks and healers, **When** an officer looks at it, **Then** nothing is suggested.
4. **Given** a suggestion, **When** nobody presses the button, **Then** nobody's role changes, also when the raids are split again.
5. **Given** a backup whose switch would cost the raid a needed buff, **When** they are suggested, **Then** the suggestion names the buff.
6. **Given** a backup in the other raid at that time, or not in a raid, **When** they are suggested, **Then** the suggestion says where they are and that they need to be moved after switching.
7. **Given** a short raid and someone elsewhere who already plays the role and can be spared, **When** an officer looks at the raid, **Then** it names them too, so a backup who was just switched is not forgotten.
8. **Given** a short raid and no backup who fits, **When** an officer looks at it, **Then** it says that nobody marked as a backup can fill in.

---

### User Story 3 - Switch back (Priority: P2)

Another tank signs up, so the backup can play what they signed up as.

**Independent Test**: Switch a person, press **Back to Fury** and find their signup as it was.

**Acceptance Scenarios**:

1. **Given** a person an officer switched, **When** an officer looks at them, **Then** it says what they signed up as.
2. **Given** that person, **When** an officer selects them and presses **Back to Fury**, **Then** their own signup counts again, including later changes to it in Raid-Helper.

### Edge Cases

- A healer who can tank is not suggested if their raid would then be short a healer.
- A person can play both missing roles: they are listed for each, and switching them removes them from the other list.
- Someone who isn't coming, was taken out for the night by an officer, or is saved to another raid this week is never suggested.
- Someone pinned to another raid is not suggested, because an officer chose that raid.
- A tank cancels after the rosters are locked: they no longer count, so the raid shows who in it could fill in. The switch works without unlocking.
- Someone brings a different class one week: only specs of the class they signed up with count, and the others stay remembered.
- Someone added by hand is remembered by the name the officer typed.
- The night is finished: nothing is suggested.

## Requirements *(mandatory)*

- **FR-001**: Officers MUST be able to tick the tank and healer specs a person can also play, from the bar that opens when they select the person. Only specs of the person's class in a role they did not sign up for are offered.
- **FR-001a** (added 2026-12-30): Healers MUST also be offered the damage specs of their class.
- **FR-002**: What a person can also play MUST be remembered for the whole guild, across nights.
- **FR-003**: It MUST only be sent to officers.
- **FR-004**: When a raid has fewer tanks or healers than it needs, its card MUST list who could switch: people in that raid first, then people without a raid, then people in another raid at the same time. In each group, those who cost the raid no needed buff come first, then those who signed up as sure to come, then the earliest signup.
- **FR-005**: The tool MUST NOT suggest a switch that leaves a person's own raid short of the role they leave.
- **FR-006**: The tool MUST NOT change anyone's role by itself. Splitting ignores what people can also play, except for spare healers in a 10-player raid (see 024, FR-008).
- **FR-007**: A switch MUST count for that night only, take one press and keep the person's spot, reserves and pin.
- **FR-008**: Officers MUST see what a switched person signed up as, and be able to undo the switch in one press.
- **FR-009**: Changes to what a person can also play, switches and undone switches MUST be in the activity log.
- **FR-010**: Suggestions MUST follow the rosters on the officer's screen, saved or not.

### Key Entities

- **Backup specs**: for each person, the tank and healer specs they can also play.

## Success Criteria *(mandatory)*

- **SC-001**: An officer marks a person as a backup in under 15 seconds, once.
- **SC-002**: An officer fills a missing tank from the raid's card in one press when a backup is in that raid.
- **SC-003**: A night with enough tanks and healers looks the same as today, apart from the ticks in the bar.

## Assumptions

- Officers fill this in from what they know. Raiders are not asked, because Raid-Helper takes one spec per signup and the project rules say raiders don't enter things twice.
- A backup plays the same character. A different character is an alt, which officers can already add by hand.
- Officers ask the person before switching them. The tool doesn't message anyone.
- Too many tanks is not covered. An officer can already change a spare tank's spec by hand.
- Soft reserves stay as they are, even if they suit the other role.
