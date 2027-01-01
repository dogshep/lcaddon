# Implementation Plan: Sunday signup reminder

**Branch**: `028-signup-reminders` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

The planner already has the week's signups. A Discord bot lets it list who is in the raider role and send a DM. It is a few calls to Discord's web API from the planner's existing server code, so it needs no hosting of its own and always shows as offline.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One role choice and one switch in Settings. Nothing on the raid page. |
| II. Keep the Tools People Know | Pass. People still answer in Raid-Helper. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Officers choose who is in the role and turn it on. |
| V. Raid Night Must Not Break | Pass. A failure only means no reminder, and `/unsigned` in Raid-Helper does it by hand. |
| VI. Public Code, Private Guild Data | Pass. The key stays in Azure and IDs are never saved. |
| VII. Game Content Is Data | Pass. The raids come from the weekly schedule. |

## How it works

1. **Which nights**: the coming Tuesday's and Thursday's nights that match a weekly raid on that day and have a Raid-Helper signup.
2. **Who**: members with the role, minus everyone on that signup, read fresh with `readEvent`. Members are matched by the planner's one-way code. Someone signed up under any status counts as answered.
3. **Discord**: `api/src/setup/discord-bot.ts` lists roles and members, and sends DMs. Only it sees the key (`DISCORD_BOT_TOKEN`).
4. **Sending**: the automatic check does it on Sundays from noon. It saves who is done before each DM, so nobody gets two. It sends a few at a time and stops when Discord says slow down. The next check carries on.
5. **Quiet hours**: the same `isQuietTime` rule as the signup ping.
6. **Timer**: `docs/timer.json` only runs from 3 PM. It gets the noon hour too: at most 3,720 of Azure's 4,000 free actions a month, up from 3,348. **Shep deploys the timer again**, with the same form as the first time.
7. **Guides**: bot setup in `docs/azure-setup.md`, and the reminder in the officer and raider guides.

## Why not Raid-Helper

Its announcements work per signup, so a person who answered neither would get two DMs each Sunday, and they only read as documented on its older site. Our own bot sends one.

## Shep's one-time setup

1. Officers make the role in Discord and give it to raiders.
2. Make an application at the [Discord developer portal](https://discord.com/developers/applications). Turn on **Server Members Intent**. Invite it with **no permissions**.
3. Save the bot key in Azure as `DISCORD_BOT_TOKEN`. Never paste it in a chat.
4. Deploy the timer again.
5. In Settings, pick the role, check **Who would get it now**, and turn the reminder on.

## Risks

| Risk | Plan |
| --- | --- |
| [Discord's policy](https://support-dev.discord.com/hc/en-us/articles/8563934450327-Discord-Developer-Policy) wants permission before an app contacts people | Officers only give the role to people who expect the reminder, and taking it away stops the DMs. |
| [Discord may block](https://docs.discord.com/developers/resources/user) a bot that opens many DMs quickly | One guild's raiders, once a week, a few at a time. |
| Someone doesn't take DMs from server members | The activity log names them. |
| The key gets out | The bot has no permissions, but could DM members. Reset the key in the developer portal. |
