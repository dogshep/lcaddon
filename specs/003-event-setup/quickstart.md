# Quickstart: checking Event Setup and the Weekly Schedule

## One-time setup

Keep both keys out of chat, screenshots and this repository.

1. In Discord, run `/apikey` and save the result in Azure as `RAID_HELPER_KEY`.
2. Make a long random password. Save it in Azure and as a GitHub Actions secret, both named `SCHEDULE_KEY`. Save the site's address as the secret `SITE_URL`.
3. In the tool's settings, paste a link to an existing Raid-Helper event and a link to the signup channel.

Use a private test channel until every check below passes.

## Checks before release

1. **Create**: make a Hyjal Summit night. One event and one sheet appear, and the page links both.
2. **Shared sheet**: make a Thursday night that shares it. No second sheet appears.
3. **Double press**: press Create twice quickly. One event appears.
4. **Lost reply**: cut the connection after posting. The next check links the event and does not post again.
5. **Schedule**: set a raid to open a few minutes from now and leave it. One event appears within 2 hours.
6. **Skip and pause**: neither posts anything.
7. **Clock change**: a raid after the change still starts at 8 PM Eastern.
8. **Logs**: the public workflow log shows only counts.
9. **No key**: remove `RAID_HELPER_KEY`. Pasting links still works.
