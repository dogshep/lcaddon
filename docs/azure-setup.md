# Put the planner online

You do this once. Keep the keys out of chat, screenshots and this repository.

1. **Site:** in the [Azure portal](https://portal.azure.com), create a **Static Web App** on the
   **Free** plan. For the source, choose **Other**, not GitHub, because this repository already has
   its own release steps.
2. **Storage:** create a **Storage account** in the same resource group, with standard performance
   and locally-redundant storage. Copy its connection string from **Access keys**.
3. **Site settings:** in the Static Web App, open **Environment variables** and add:
   - `STORAGE_CONNECTION`: the connection string from step 2
   - `OFFICER_KEY`: a long random password with only letters, numbers, `-` and `_`
4. **Release key:** in the Static Web App, choose **Manage deployment token** and copy it. In this
   repository on GitHub, open **Settings > Secrets and variables > Actions** and save it as
   `AZURE_STATIC_WEB_APPS_API_TOKEN`.
5. **First release:** on GitHub, open **Actions > Release** and re-run the latest run.
6. **Officer link:** open `https://YOUR-SITE/officer#key=YOUR-OFFICER-KEY`, then enter
   your name to get your own link. Add the other officers under **Settings > Officers**, send each
   their link, then turn off the shared link there.

If every officer loses their link, set `OFFICER_KEY` to a password you never used before and open the
address in step 6 with it. The one that was there when the shared link was turned off stays off.

After that, every change merged to `main` goes online once its checks pass.

## Let the planner create signups

1. In Discord, run Raid-Helper's `/apikey` command. Only you should see the reply.
2. In the Static Web App, open **Environment variables**, add `RAID_HELPER_KEY` with that key as its
   value, and select **Apply**.
3. On the planner's **Settings** page, under **Discord & Sheet**, paste the channel's link
   and the link of any earlier Raid-Helper signup from your server. Start with a private test
   channel. For a forum, link the forum itself, so each night should get its own thread.

Without this key, pasting links still works.

## Let the planner read Warcraft Logs

1. Sign in to Warcraft Logs and open [your API clients](https://www.warcraftlogs.com/api/clients). Select
   **Create Client**, name it "Last Call raid planner", enter your site's address as the redirect URL, and leave **Public Client** off.
2. In the Static Web App, open **Environment variables**, add `WARCRAFT_LOGS_ID` with the client ID and
   `WARCRAFT_LOGS_SECRET` with the client secret, and select **Apply**.
3. On the planner's **Consumes** page, pick a past night and save its report's link.

Without this key, saved results still show, but no new report can be read.

## Let the planner post rosters

1. In Discord, open the settings of the forum (or channel) your signups go to, then
   **Integrations > Webhooks > New Webhook**. You need the Manage Webhooks permission. Name it, for
   example "Last Call rosters", and select **Copy Webhook URL**.
2. In the Static Web App, open **Environment variables**, add `DISCORD_WEBHOOK` with that address as
   its value, and select **Apply**. Anyone who has the address can post in your forum, so treat it
   like a key.
3. Post the rosters of a test night, and check that they land under its signup.

A webhook only reaches the forum it was made in. If signups move to another forum, change the
webhook's channel in Discord. Posts made with an earlier webhook can't be updated by a new one.

Without a webhook, **Copy link for raiders** still works.

## Post weekly raids automatically

GitHub calls the planner about once an hour, and the planner posts what is due. GitHub often skips
hours, so also set up the [timer](#update-rosters-before-a-raid), which uses the same password.

1. Make a long random password with only letters, numbers, `-` and `_`. Do not reuse the officer key.
2. In the Static Web App, open **Environment variables**, add `SCHEDULE_KEY` with that password, and
   select **Apply**.
3. In this repository on GitHub, open **Settings > Secrets and variables > Actions** and add two
   secrets: `SCHEDULE_KEY` with the same password, and `SITE_URL` with the planner's address, such as
   `https://YOUR-SITE`.
4. On GitHub, open **Actions > Weekly raids** and select **Run workflow**. The log should say
   `Posted: 0, failed: 0`.
5. On the planner's **Weekly raids** page, add Tuesday and Thursday, check their dates, then turn
   them on.

The password can only start this check. If a raid can't be posted, the run fails and GitHub emails
you, depending on your notification settings. GitHub stops hourly runs after 60 days without changes
to the repository, and the planner's page warns when no check has run for a day. To start it again,
open **Actions > Weekly raids** and enable it.

## Update rosters before a raid

A free timer in Azure calls the planner every 15 minutes from 3 PM to midnight Eastern, also after the
clocks change. The planner then updates a posted roster 2 hours, 1 hour and 15 minutes before its raid.
Raids that start before 5 PM may miss some of these updates.

1. In the Static Web App, open **Environment variables** and copy the value of `SCHEDULE_KEY`. If there
   is none, do steps 1 and 2 of [Post weekly raids automatically](#post-weekly-raids-automatically) first.
2. Open [the timer's form in Azure](https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Fdogshep%2Flcaddon%2Fmain%2Fdocs%2Ftimer.json).
3. Choose the planner's resource group, enter the planner's address, such as `https://YOUR-SITE`, and
   paste the password as **Schedule Key**. Select **Review + create**, then **Create**.
4. Open the new `raid-planner-timer`, select **Run** once, and look at **Runs history**. It should say
   **Succeeded**.

The timer also posts the weekly raids that are turned on, a minute or two after signups open. Set them
to open between 3 PM and midnight Eastern. Up to two can open at once, and a third waits 15 minutes.

It stays free because Azure includes 4,000 actions a month and this uses at most 3,348: a start and two
calls, 36 times a day. Don't make it run more often, and don't add other Logic Apps without checking the
[current price](https://azure.microsoft.com/en-us/pricing/details/logic-apps/). To stop it, open it and
select **Disable**.
