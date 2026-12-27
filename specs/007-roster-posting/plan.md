# Implementation Plan: Roster Posting

**Branch**: `007-roster-posting` | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

A Discord webhook posts the saved rosters in the thread Raid-Helper opened for the night, and later edits that message.

## What was checked

- A webhook can post in an existing thread of its own forum with `thread_id`, and edit its own messages there ([Discord's documentation](https://docs.discord.com/developers/resources/webhook)).
- For a signup in a forum, Raid-Helper's event has the thread's id as its `channelId`. Read from the guild's test event on 2026-12-27.
- `allowed_mentions` with an empty list stops every ping, and the `SUPPRESS_NOTIFICATIONS` flag stops the sound and pop-up.
- Shep's first real post worked on 2026-12-27.
- Raid-Helper's events carry the emoji of each spec. A webhook made in Discord can show emojis of other servers if @everyone has **Use External Emojis** in that channel ([a Discord report that explains it](https://github.com/discord/discord-api-docs/issues/5274)). Discord's reply shows whether it kept them.
- **Not yet checked**: the icons in a real post.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One button on the raid night's page. |
| II. Keep the Tools People Know | Pass. Raiders read the rosters where they signed up. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Nothing is posted without a preview and a press. |
| V. Raid Night Must Not Break | Pass. The link for raiders works without Discord. |
| VI. Public Code, Private Guild Data | Pass. The webhook's address stays in Azure. |
| VII. Game Content Is Data | Not affected. |

## How it works

1. `POST /nights/{id}/rosters/post` takes the versions the officer previewed and refuses if they are outdated.
2. The first post asks Discord for the webhook's channel and Raid-Helper for the signup's. If they are the same, it is a normal channel. Otherwise the signup's is used as the thread.
3. A `roster-post` record keeps the message, its thread and a hash of its text. The page compares the hash with the current rosters to say whether the post is out of date.
4. The record is marked busy before Discord is called, so two presses make one post.

## Project Structure

```text
shared/src/roster-post.ts           # what the post says, also used for the preview
api/src/setup/discord-webhook.ts    # the webhook, and Discord's format and limits
api/src/setup/roster-message.ts     # the saved record, and whether it is out of date
api/src/setup/post-rosters.ts       # posting and updating
web/src/parts/PostRosters.tsx       # the preview
```

## Risks

| Risk | Plan |
| --- | --- |
| A weekly raid posts to a different forum than the webhook's | The page says the webhook can't reach the signup. More webhooks can be added if the guild needs them. |
| Discord loses the reply to a new post | The officer is told to look first. A webhook can't list its messages, so the tool can't check by itself. |
| The thread was closed after a quiet week | The page says to write in it, which reopens it. |
