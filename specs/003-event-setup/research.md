# Research: Event Setup and Weekly Schedule

Checked on 2026-12-27 against each site's own documentation.

## 1. Creating the signup

- **Decision**: `POST https://raid-helper.xyz/api/v4/servers/{serverId}/channels/{channelId}/event` with the server's key in the `Authorization` header.
- **Rationale**: it is a [documented call](https://raid-helper.xyz/documentation/api). It takes `leaderId`, `templateId`, `date`, `time` (both can be Unix times), `title`, `description`, `advancedSettings` and `softres`. The reply holds a status and the new event.
- **Key**: an admin gets it with `/apikey` in Discord.
- **Premium**: the documentation marks only webhooks and Discord's own events as Premium in the parts we need. The [Premium page](https://raid-helper.xyz/premium) lists recurring events, which this plan does not use.
- **What to handle**: the guild's test event is a forum post, so its channel ID is the post itself. Officers paste a link to the forum or channel instead.

## 2. Creating the sheet

- **Decision**: let Raid-Helper make the sheet, using the `softres` part of the same call.
- **Rationale**: it is documented, so one call makes both. It knows all three raids: `hyjalsummit`, `barrowdeeps` and `onyxia-forever`. It also sets `faction`, `resLimitPerCharacter`, `resLimitPerItem`, `discordProtection`, `hideReserves` and `botBehaviour` (`dm`, `req` or `none`). The event then carries `softresId`.
- **Limits**:
  - One raid per sheet.
  - It only creates sheets. There is no documented way to attach an existing one, so Thursday's event links Tuesday's sheet in its text.
  - The documentation does not mention the sheet's raid-leader token. T002 checks who receives it. Importing reserves and Gargul exports work without it.
- **Alternative**: posting softres.it's own form directly. Other projects do this, but it is undocumented and could break without notice. Kept only as a fallback that would need Shep's approval.

## 3. Running on a schedule

Azure's free functions [only run when called](https://learn.microsoft.com/en-us/azure/static-web-apps/apis-functions), so something must call the tool.

| Option | Cost | Setup | Weak point |
| --- | --- | --- | --- |
| **Hourly GitHub Actions check (chosen)** | Free for a public repository | One key saved in two places | Can run late, and [stops after 60 days without repository activity](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule) |
| Raid-Helper recurring events | Premium | In Discord | The tool would have to find each new event, and Thursday could not reuse Tuesday's sheet |
| Raid-Helper's `schedule` field | Not clear | None | The event has no ID until it posts, so the page could not be made with it |
| A separate Azure timer | Expected to be very small | More Azure setup | Another thing to look after |

- **Rationale**: the check only asks "is anything due?". A late or missed run is picked up by the next one. It runs away from the top of the hour, when GitHub is busiest.
- **Covering the weak point**: opening the officers' page also runs the check, and the page warns when no automatic check has run for a day.

## 4. Never posting twice

- **Decision**: save a "posting" record for that raid and date before calling Raid-Helper. Storage refuses a second record with the same name.
- **If the reply is lost**: the record becomes "unsure". The next check reads the server's event list and looks for our page link, which is unique to that night. If it finds the event, it links it. If the list loads and the event is not there, it posts again. If the list does not load, it waits.
- **What to handle**: T002 checks whether that list includes the event text. If not, the tool reads each event with the same start time.

## 5. Still to prove with a real key

Shep's first real post, on 2026-12-27, settled these:

- Creating works without Premium in a text channel. A forum is still untried, but the guild's earlier test signup, made in Discord, is a forum post with its own thread, named after the signup's title. Shep wants a thread for each night, titled like "Hyjal Summit, Tue Dec 29".
- The sheet is made, linked in the text, and its ID is in the event. Its owner is the event leader's Discord account.
- The signup offers the same classes and specs as one made in Discord.

T002 still has to answer the rest of these:

1. Creating works in a forum channel.
2. How failures and rate limits look.
3. Whether a new sheet stops one person reserving the same item twice, which the guild does not allow. The documentation has no setting for it.
