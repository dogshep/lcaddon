# Feature Specification: Excused absences

**Feature Branch**: `029-excused-absences`

**Created**: 2027-01-01

**Status**: Waiting for Shep. Merging the pull request with this plan approves it.

**Input**: Shep: "Let's also make a way to mark an 'excuse absence'. This does not NEED a reason but optional to add. Only officers can do this and the reason should not be public ever."

## What it does

An officer can mark someone **excused** for a night, with a reason or without one.

- On **Attendance**, an excused night shows a grey **E** instead of red **A** or an empty square.
- It is left out of **Att. %**, so it neither helps nor hurts.
- Only 20-player nights can be excused, because no other night counts against anyone.
- Someone who raided anyway shows as raided.

## Where an officer does it

1. **After the raid, on Attendance.** Select a name. Each 20-player night in the list that is red or empty has **Excuse**. This opens a **Reason (optional)** box and **Save**. An excused night has **Remove excuse**.
2. **Before the raid, on the raid night's page.** In a person's **Details**, tick **Excused** and add a reason if you like. This is for someone who tells an officer ahead of time. It only works for people on that night's signup.

## Who sees it

Only people with an officer link. Raiders, reviewers, Discord posts, the Google Sheet, the addon's text and the activity log never get the reason, and raiders and reviewers are not told that anyone was excused.

## Requirements

- **FR-001**: An officer can excuse a person for a night, and remove the excuse. The reason is optional, up to 200 characters.
- **FR-002**: An excused night is shown as **E** and is not part of **Att. %**. With no other counted night, **Att. %** is a dash.
- **FR-003**: Nothing sent to a browser without an officer link says who is excused or why.
- **FR-004**: The activity log says who excused whom and for which night, never the reason.
- **FR-005**: Deleting a night deletes its excuses.

## Not included

- Raiders asking to be excused by themselves.
- Excusing someone for a range of dates, such as a holiday.
- Any effect on splits, loot or the missing signups message.
