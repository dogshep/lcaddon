# Implementation Plan: Discord Login for Officers

**Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

Signing in with Discord gives the browser its own key, which it sends exactly as it sends the key from an officer link today. The check in `whoIs` accepts both, so no other call changes.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Hosting**: Azure's own login supports Discord only on the paid Standard plan ([Microsoft's docs](https://learn.microsoft.com/azure/static-web-apps/authentication-custom)), so the tool talks to Discord itself and stays on the Free plan.

**Discord**: the authorization code flow with PKCE and the `identify` scope. With PKCE, Discord does not need a client secret ([Discord's docs](https://docs.discord.com/developers/topics/oauth2)), so there is no new secret to keep. Read on 2026-12-31; not yet tried with a real application.

**Storage**: officers stay in one record. Each officer gains two optional fields, and records saved before this keep working:

| Field | What it is |
| --- | --- |
| `discord` | One-way code of their Discord ID, made with `playerId`, or missing |
| `sessions` | Up to 10 signed-in browsers: `{ keyHash, lastUsed }`. An 11th replaces the one unused for longest |
| `keyHash` | As today, but null once the officer turns off their link |

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One button on Raid tools and one in Settings. The raid page is untouched. |
| II. Keep the Tools People Know | Pass. Officers already use Discord. |
| III. No Accounts for Raiders | Pass. Only officers can sign in, and it is optional. The principle's line about a later Discord login is updated at release. |
| IV. Officers Decide | Pass. Officers decide who is on the list. |
| V. Raid Night Must Not Break | Pass. Discord is asked only while signing in. Links are the manual way. |
| VI. Public Code, Private Guild Data | Pass. The client ID is not a secret, but is set in Azure. No Discord ID is saved. |
| VII. Game Content Is Data | Not affected. |

## How it works

1. **Leaving**: the browser makes a random `state` and PKCE verifier, keeps them in its own storage for 10 minutes with the page to return to, and opens Discord.
2. **Returning**: Discord sends the person to `/signin`. The page takes the code out of the address, checks `state`, and sends the code and verifier to the tool.
3. **Checking**: the tool trades the code for a token, reads the person's ID, revokes the token and turns the ID into its one-way code.
4. **Signing in**: if an officer has that code, the browser gets a new key and only its hash is saved. If not, the answer is a plain refusal.
5. **Connecting**: the same trip, but the last step saves the code on the officer who is asking.

## Calls

| Call | Who | What it does |
| --- | --- | --- |
| `GET /sign-in` | anyone | The Discord client ID, or null when it is not set up |
| `POST /sign-in` | anyone | Takes the code, verifier and return address. Returns a key once, or refuses |
| `POST /sign-out` | officer | Ends this browser's sign-in |
| `PUT /officers/me/discord` | officer | Connects the asking officer's Discord. Refused for the shared link |
| `DELETE /officers/me/discord` | officer | Disconnects it and ends their Discord sign-ins. Refused while their link is off |
| `POST /officers/me/link-off` | officer | Turns off their own link. Refused unless signed in with Discord |
| `POST /officers/{id}/replace` | officer | As today, and also ends the Discord connection and every sign-in |

`GET /officers` also says who has Discord connected, whose link is off, and whether this browser uses a link or a sign-in. The two new open calls go on the list in `api/tests/access.test.ts`.

## Project Structure

```text
api/src/auth/officer.ts       # whoIs also accepts sign-ins
api/src/auth/officers.ts      # connect, disconnect, link off, reset
api/src/auth/sign-in.ts       # new: sign in and out
api/src/setup/discord-login.ts # new: the only code that talks to Discord's login
web/src/sign-in.ts            # new: leaving for Discord and coming back
web/src/pages/SignIn.tsx      # new: where Discord returns to
web/src/pages/RaidTools.tsx   # the button for people without access
web/src/parts/Officers.tsx    # connect, turn off, reset, sign out
```

## Risks

| Risk | Plan |
| --- | --- |
| Someone with a leaked link connects their own Discord | It shows in Activity and the officer list, an existing connection can't be replaced from a link, and **Reset access** clears everything at once. |
| Someone tricks an officer into signing in or connecting as someone else | `state` and the verifier must match the ones this browser made. |
| **Copy my link** hands out a sign-in key instead of a link | The button is hidden for sign-ins, with a test. |
| Strangers call `POST /sign-in` over and over | Badly formed codes are refused before Discord is asked, and nothing is saved for a refused sign-in. |
| An officer is locked out | Links stay on by default, any officer can reset another, and `OFFICER_KEY` stays the way back in. |

## What Shep does once

1. Create an application in Discord's Developer Portal and add the site's `/signin` address as its redirect.
2. Save its client ID in Azure as `DISCORD_CLIENT_ID`. Without it, the feature stays hidden.

`docs/azure-setup.md` will have the exact steps.
