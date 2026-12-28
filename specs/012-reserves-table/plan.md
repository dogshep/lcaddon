# Implementation Plan: Soft Reserves Table

**Branch**: `012-reserves-table` | **Date**: 2026-12-28 | **Spec**: [spec.md](./spec.md)

## Summary

The raid page already has everything the table needs: the reserves, who they belong to and the rosters on screen. One shared rule turns them into rows, and one new part of the page shows, searches and sorts them. Reading softres.it a little more often makes it feel live.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: nothing new is stored, and the API sends nothing new.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. No new page or setting. One table on the raid page, 10 rows until someone asks for more. |
| II. Keep the Tools People Know | Pass. People still reserve on softres.it. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. It only shows. |
| V. Raid Night Must Not Break | Pass. The last good data stays, with its age. A pasted export fills the table too. |
| VI. Public Code, Private Guild Data | Pass. Tests use made-up people. |
| VII. Game Content Is Data | Pass. Items and bosses come from the sheet. |

## How it works

1. **Rows**: `reserveRows` in `shared/src/reserve-table.ts` takes the raids, the rosters on screen, the matched people and unmatched characters of each sheet, and who isn't coming. It returns, for each item number, its name, boss, total, and the people in each raid and in none. A person counts once in the total.
2. **Table**: `web/src/parts/ReservesTable.tsx` goes between the raids and the loot. Search and sorting happen in the browser. The column titles are buttons in a real table with `aria-sort`, so keyboards and screen readers work. On a phone each item becomes a small block with a line for each raid, and the titles become a row of buttons.
3. **Names** use the same class colors as the rest of the page. If names elsewhere on the page become links to the armory, these do too, with the same part.
4. **Same count everywhere**: the "Wanted by more than one person" list on `web/src/parts/RaidCard.tsx` leaves out people who aren't coming.
5. **Fresher data**: `web/src/pages/Night.tsx` asks for a refresh every minute instead of every two, and once when its tab is shown again. `api/src/nights/refresh.ts` keeps one read for all visitors but lowers its limit from 60 to 50 seconds. Otherwise a page that asks every 60 seconds could arrive just too early and wait another minute. This also makes signups fresher.
6. **Age**: the table shows the sheet's own `refreshedAt`, the oldest one if there are several.

## Limits of "real time"

- softres.it's CSV address answered without a login on 2026-12-28. Its reply marks it as not cached (`no-cache`), so a read should give the current reserves. The address is undocumented and names no rate limit.
- One night with open pages causes at most about 75 reads an hour, instead of up to 60 today. Nights nobody is looking at are not read more often.
- Cost: no new service. Storage is used up to twice as much while pages are open. That is estimated at under a cent a month, and checked on the Azure bill after the first week.

## Project Structure

```text
shared/src/reserve-table.ts       # the rows
web/src/parts/ReservesTable.tsx   # the table, search and sorting
web/src/parts/RaidCard.tsx        # leaves out people who aren't coming
web/src/pages/Night.tsx           # shows the table, asks every minute and on return
api/src/nights/refresh.ts         # the 50 second limit
```

## Risks

| Risk | Plan |
| --- | --- |
| softres.it limits or blocks more frequent reads | The page keeps the last reserves and shows their age. The interval is one number to change back. |
| It changes the page during the raid test | Shep accepted this on 2026-12-28. The table adds to the page and changes nothing that rosters, locking or posting use. |
| Names on the page are being changed at the same time for armory links | Whichever is merged second uses the other's part for names. |

## Complexity Tracking

No violations.
