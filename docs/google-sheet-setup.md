# Send raid nights to a Google Sheet

You do this once, in about ten minutes. Google does not charge for this use. The planner gets its
own Google account, called a service account, which can only open the sheets you share with it.

1. **Project:** open the [Google Cloud console](https://console.cloud.google.com/projectcreate) and
   create a project called `raid-planner`.
2. **Turn on Sheets:** with that project selected, open the
   [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) and
   select **Enable**.
3. **Service account:** open
   [Service accounts](https://console.cloud.google.com/iam-admin/serviceaccounts), select **Create
   service account**, name it `raid-planner` and select **Done**. It needs no roles.
4. **Key:** open the new account, then **Keys > Add key > Create new key > JSON**. A file downloads.
   Anyone who has it can open the sheets you share, so keep it private.
5. **Azure:** in the [Azure portal](https://portal.azure.com), open the `raid-planner` Static Web
   App, then **Settings > Environment variables**. Add `GOOGLE_KEY`, paste everything in the file as
   its value, and select **Apply**. Then delete the downloaded file.
6. **Sheet:** create a [new Google Sheet](https://sheets.new). On the planner's **Settings** page,
   copy the address shown under **Google Sheet**. Share the sheet with that address as an
   **Editor**.
7. **Connect:** paste the sheet's link on the same page and select **Save Google Sheet**. The page
   says **Connected** when the planner can open it.

Each raid night then gets its own tab, which follows its signups, reserves and saved rosters. The
planner locks its own columns and leaves **Notes** open. Notes also show on the night's page, for
officers only. As the owner of the sheet you can still edit the locked columns, but the next update
replaces what you type there. Deleting a night in the planner leaves its tab in the sheet.
