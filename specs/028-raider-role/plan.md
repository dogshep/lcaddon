# Implementation Plan: Raider role and signup reminders

**Branch**: `028-raider-role` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

Raid-Helper already knows how to DM members of a "raider role" who haven't answered a signup. What is missing is a role that only raiders have. The planner already knows who raided, so it gets a bot that keeps that role up to date, and asks Raid-Helper for the reminder.

## What was checked (2027-01-01)

| Fact | Source | Sure? |
| --- | --- | --- |
| Raid-Helper's `/unsigned` and announcements only consider members with a raider role, set with `/set raider_roles` | [Reference](https://raid-helper.xyz/documentation/reference) | Yes, documented |
| Its announcements can DM the unsigned a set time before an event, and only people who haven't reacted at all | [Home](https://raid-helper.com/), [commands](https://raid-helper.com/commands) | Documented, but on its older site. Not tried: T001 |
| Announcements are not on the Premium list (its "Reminders" are members' own reminders) | [Premium](https://raid-helper.xyz/premium) | Not tried: T001 |
| The planner can set the announcement when it creates the event | The [API page](https://raid-helper.xyz/documentation/api) doesn't show the field | **No**: T002 |
| Listing members needs the Server Members switch in the developer portal. Adding a role needs Manage Roles | [Discord](https://docs.discord.com/developers/resources/guild) | Yes, documented |
| Discord warns against bots opening many DMs, and its policy wants permission before an app contacts people | [Users](https://docs.discord.com/developers/resources/user), [policy](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy) | Yes. A reason not to send our own |

## Technical Context

TypeScript on Node.js 22 and React, as now. No new library: the bot is a few calls to Discord's web API from the planner's existing server code. It never connects and waits, so it needs no hosting of its own. It always shows as offline in Discord.

**Storage**: the chosen role's ID in `settings`, and a small record of people kept or removed, by the planner's one-way code.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. A tab on Attendance and two settings. Nothing on the raid page. |
| II. Keep the Tools People Know | Pass. Raid-Helper sends the reminder. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Officers choose the role and confirm every removal. |
| V. Raid Night Must Not Break | Pass. If Discord fails, finishing a night still works and roles can be given by hand. |
| VI. Public Code, Private Guild Data | Pass. The key stays in Azure and IDs are never saved. |
| VII. Game Content Is Data | Pass. |

## How it works

1. **Who**: `shared/src/raider-role.ts` returns who to add and who has stopped raiding, from finished nights, using the same counting and name joining as `regulars.ts`.
2. **Discord**: `api/src/setup/discord-bot.ts` lists roles and members, and adds or removes the one saved role. Like the webhook file, only it sees the key (`DISCORD_BOT_TOKEN`).
3. **Matching**: each member's ID is turned into the planner's code and compared. Nothing about other members is kept or returned.
4. **Adding**: after **Finish night** or a correction. Discord limits how fast roles change, so on "slow down" it stops, and the timer finishes the rest.
5. **Page**: `officer` calls to read the list, and to add, remove or keep. Each change is in the activity log.
6. **Reminders**: a switch on each weekly raid, and `setup/post-night.ts` adds the announcement when it creates the signup. If T002 shows the API can't, an officer adds it on Raid-Helper's website after each post, and the switch is left out. FR-005: no announcement if another reminder falls within 24 hours.
7. **Guide**: `docs/azure-setup.md` gets the bot setup, and `docs/officer-guide.md` and `docs/raider-guide.md` the rest.

## Shep's one-time setup

1. In HereForever, make a role called **Raider**.
2. Make an application at the [Discord developer portal](https://discord.com/developers/applications). Turn on **Server Members Intent**. Invite it with only **Manage Roles**.
3. In the server's role list, put the bot's role just above **Raider** and below every officer role. Discord lets it change any role below its own, and the planner only ever touches Raider.
4. Save the bot key in Azure as `DISCORD_BOT_TOKEN`. Never paste it in a chat.
5. In Discord, run `/set raider_roles` and pick **Raider**. Do this even if Raid-Helper already has a raider role set, or its reminders go to the wrong people.

## Risks

| Risk | Plan |
| --- | --- |
| Raid-Helper's free DM reminder doesn't work as documented | T001 finds out before anything is built. If it fails, stop and re-plan with Shep: our own DMs need raiders to opt in first. |
| The key gets out | It can change roles below the bot's own. Reset it in the developer portal. Keeping the bot low limits the damage. |
| Someone blocks Raid-Helper's DMs | They get no reminder. The missing signups list still shows them. |
| A regular was only ever added by hand | Listed as not matched, for an officer to give the role in Discord. |

## Complexity Tracking

A second Discord credential, beside the webhook. A webhook can't list members or give roles.
