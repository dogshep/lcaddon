# Keep the planner healthy

Set these up once, most important first. The settings are in the
[Azure portal](https://portal.azure.com) and on GitHub.

## Azure

1. **Lock against deletion:** open the `raid-planner` resource group, then **Settings > Locks > Add**,
   and choose **Delete**. Nobody can then delete the site or the storage account by accident. The lock
   does not protect the raid nights inside the storage account.
2. **Cost alert:** open the subscription, then **Budgets > Add**. Set $5 a month, with emails at 50% and
   100% of actual cost. A budget only sends email. It never stops anything, and costs can show up a day
   late.

## GitHub

1. **Protect `main`:** download [`main.json`](../.github/rulesets/main.json), then in this repository
   open **Settings > Rulesets > New ruleset > Import a ruleset** and choose the file. Changes
   then need a pull request with passing checks, and no approval from a second person.
2. **Security alerts:** under **Settings > Advanced Security**, turn on **Private vulnerability
   reporting**, **Dependabot alerts**, **Dependabot security updates** and **CodeQL default setup**.
   All are free for public repositories.
3. **Actions:** under **Settings > Actions > General**, set the workflow permissions to read-only, and
   require approval for outside contributors' workflows.

## If something goes wrong

- **The planner is down:** GitHub is set to call it every hour, but in practice does so only every 5 to
  11 hours, and fails the [Weekly raids](../.github/workflows/schedule.yml) run when it doesn't answer.
  Don't count on hearing about it before a raider does.
- **A release failed:** the [Release](../.github/workflows/release.yml) run ends by asking the planner
  for its home page. If that step fails, the new version is probably online and broken, so revert it as
  below. If an earlier step fails, the older version is still online.
- **A release broke it:** on GitHub, open the merged pull request and select **Revert**, then merge the
  new pull request. The older version goes online once its checks pass.
- **The storage account was deleted:** in the portal, open **Storage accounts > Restore** within 14
  days. Don't create a new account with the same name first.
- **A raid night was deleted or overwritten:** Azure can't bring back single records from table
  storage. The night's tab in the Google Sheet still has its rosters.

## If a key gets out

Replace it at once, wherever it was seen. Deleting the message or commit is not enough.

- **Storage:** in the storage account, open **Access keys** and copy the connection string of the key
  that did not get out. Put it in the Static Web App as `STORAGE_CONNECTION`, select **Apply**, and
  check that the planner still opens your raid nights. Then select **Rotate key** on the one that got
  out.
- **Release key:** in the Static Web App, choose **Manage deployment token > Reset token**, then save the
  new one on GitHub as `AZURE_STATIC_WEB_APPS_API_TOKEN`.
- **Everything else:** make a new one the way the [Azure](azure-setup.md) or
  [Google Sheet](google-sheet-setup.md) steps describe, replace the old value, then remove the old key
  where it was made.

## Now and then

- **Monthly:** Dependabot opens pull requests with updates. Merge them once the checks pass.
- **By April 30, 2027:** Azure Functions stops supporting Node.js 22, which the planner uses. Move it to a
  newer version that Static Web Apps offers. On 2026-12-27 its list ended at 22.
