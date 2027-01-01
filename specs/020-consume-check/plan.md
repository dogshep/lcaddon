# Implementation Plan: Consume check

**Branch**: `020-consume-check` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

A page everyone can open, where officers add the reports. The server reads a Warcraft Logs report, keeps only which consumes each raider had on each boss, and compares that with [the consume lists](./contracts/consume-lists.md).

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: one new record per night, `logs`, with the report codes, and one per report, `found`, with what was in it. The labels and results are worked out when the page opens, so a corrected list is right at once for old nights too.

**New setting in Azure**: `WARCRAFT_LOGS_ID` and `WARCRAFT_LOGS_SECRET`, from a free Warcraft Logs client.

## Why the API

Shep would rather not need the API, so the other ways were checked on 2026-12-29:

| Way | Result |
| --- | --- |
| Read the report's web page | No. `forever.warcraftlogs.com` answers with a "confirm that you are a human" page. Getting around it is not an option. |
| [Warcraft Logs API](https://www.archon.gg/wow/articles/help/api-documentation) | Works for public data with a free key, has a points limit per hour, and needs approval only for commercial use. |
| The combat log file | Needs no key, but someone must have the file. It becomes the backup (User Story 3). |

One key serves every officer, and raiders and officers never see it.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. Its own page, and nothing on the raid page. |
| II. Keep the Tools People Know | Pass. The guild keeps logging as it does today. |
| III. No Accounts for Raiders | Pass. Raiders do nothing, and see the results without a login. |
| IV. Officers Decide | Pass. It only informs. It changes no split, spot or loot. |
| V. Raid Night Must Not Break | Pass once User Story 3 is built. Until then a saved result stays with its age, but a new report can't be read while Warcraft Logs is down. |
| VI. Public Code, Private Guild Data | Pass. The key stays in Azure, report links and links to raid nights go only to officers, and tests use made-up people. |
| VII. Game Content Is Data | Pass. The lists and labels are game data. |

## How it works

1. **The lists**: `shared/src/game-data/consumes.ts` holds the consumes with their spells, the groups, and one entry per spec with labels and the guide's date.
2. **The rules**: `shared/src/consumes.ts` takes what was found and returns each raider's results. It has no storage or page code, so the rules are tested alone, and User Story 3 can run them on a file.
3. **Reading a report**: `api/src/imports/warcraft-logs.ts` asks for the fights with their players and specs, then for three kinds of events, limited to the spells on the lists: what each player had at the pull, buffs that came and went, and casts such as potions. Replies come in pages and are followed to the end.
4. **Had it at the pull**: the log's own list of buffs at the pull decides. Where a log has no such list, a buff that ends during the fight without starting in it was there before. If neither can tell, the result is "Not in this log".
5. **Weapon oils and stones**: these are not buffs, so they are only known if the log records the weapon's temporary enchant. T001 finds out. If it doesn't, the column says "Not in this log" for everyone and is left out of the lists at the top.
6. **The calls**: `GET consumes` lists nights and `GET consumes/{id}` returns one night's results, both for anyone. Raiders open a night's results by a separate ID, so they never get the link to its page. `PUT consumes/{id}` saves the links and reads them, and is for officers. Only report codes from `warcraftlogs.com` links are accepted, and the server builds the address itself.
7. **The page**: `web/src/pages/Consumes.tsx`. What stands out comes first, then the table on a computer. A phone shows a list of raiders that open.

### Reports on their own

Approved with User Story 4. The `logs` record gets the report's own name and date when no raid night has it, and its own ID. `POST consumes` saves one, `PUT consumes/{id}` changes it or a raid night's reports, and `DELETE consumes/{id}` removes it, all for officers. The two calls to look stay as they are. It uses the spec the log gives, because there are no signups.

### Without Warcraft Logs

Planned on 2026-12-31, from [a real file](./research.md). Approved by Shep the same day. **Recommendation: do all three, in this order.** The first corrects what the page says today, the second frees it from Warcraft Logs, and the third is the only one that can prevent a miss instead of reporting it.

**Step 1, correct the page.** The five elixirs get a mark in `shared/src/game-data/consumes.ts` that says the game leaves them out at the pull. `foundOn` then can't take their absence as missing, and the rules answer "Not in this log". Next, the reader asks Warcraft Logs for these five from the start of the report instead of only within fights. If the reply has them, they count as in the file. Whether it does is unknown, and needs the key on the live site. Saved reports are corrected at once for the first part, and by **Read again** for the second.

**Step 2, the file.**

1. `shared/src/combat-log.ts` takes lines and returns the same `FoundLog` as a report, so every rule, label and page stays as it is. It has no browser code and is tested alone.
2. It follows each listed buff from start to end through the whole file, and joins that with the game's list at the pull. A buff older than its own length, or one whose raider died, doesn't count.
3. Food is known by the "Well Fed XP Boost" (1243969) that every food gives beside its own buff. In four real files it was there exactly when a food buff was.
4. The spec comes from the signup, then from an officer's pick, as today. Without either, it is worked out from what they cast on that boss, or else that night. That was right for all 20 raiders of the real file. Talent points were the first idea, but nothing says which tree a point is in.
5. The page reads the file in pieces, so it doesn't freeze and a big file doesn't fill the memory. Raids are told apart by zone and by gaps over an hour.
6. `PUT consumes/{id}` and `POST consumes` also accept a found log. The server checks its shape and size with `check`, and keeps only listed spells. An officer could send a made-up one, but they can already pick specs and remove reports, and the activity log says who saved it.
7. Two logs of one raid are matched today by boss name and time. Names differ between a file and a report, so time and shared raiders decide instead.

**Step 3, the ready check.** Built on 2027-01-01 at Shep's request, before T020 has shown that buffs can be read inside a raid between bosses. Elixirs the game may hide are listed as not sure until T024. Method Raid Tools, which Shep has, reads them the same way, so its `/rt flask` and `/rt food` answer that without any code from us.

1. `npm run addon:lists` writes `addon/LastCallRaids/Consumes.lua` from the game data, and a test fails if the two differ.
2. `Ready.lua` holds the rules: buffs and a spec in, what is missing out. `Game.lua` gets the calls to read buffs and to hear a ready check. Specs come from the pasted night, which already has them.
3. The list is its own small window in the Neon look. **Tell the raid** uses the same spaced-out posting as boss jobs.
4. Raiders who also run Method Raid Tools see no change. Ours adds the elixirs by spec and the post to raid chat.

What raiders notice: step 1 removes wrong names from the page, step 2 nothing, and step 3 a line in raid chat when an officer posts it.

### Exactly what to bring

Item numbers and icon names go next to the spells in `shared/src/game-data/consumes.ts`. All were found in Wowhead's guides and checked against its tooltips on 2026-12-31. The page builds links and pictures the way the loot list does. Nothing saved changes, so older reports show them too.

## Project Structure

```text
shared/src/game-data/consumes.ts     # items, spells, groups, and each spec's list
shared/src/consumes.ts               # the rules
api/src/imports/warcraft-logs.ts     # reads a report
api/src/nights/consumes.ts           # the links, the saved record and the view
api/src/services.ts                  # the Warcraft Logs client, null without a key
api/src/router.ts                    # two calls to look, one for officers to save
web/src/pages/Consumes.tsx           # the page
shared/src/combat-log.ts             # step 2: reads a file into the same form as a report
web/src/parts/ConsumeFile.tsx        # step 2: picks the file and the raid
addon/LastCallRaids/Consumes.lua     # step 3: the lists, written from the game data
addon/LastCallRaids/Ready.lua        # step 3: who isn't ready
web/src/parts/ConsumeLinks.tsx       # the report links, for officers
web/src/parts/ConsumeResults.tsx     # what is missing, and the table
web/src/parts/ToolsHeader.tsx        # the menu
```

## Risks

| Risk | Plan |
| --- | --- |
| No WoW Forever report has been read yet, so what it records at the pull is unknown | T001 checks a real report before anything is released. |
| Someone is wrongly called missing | "Not in this log" is separate from missing, and SC-002 checks five raiders by hand. |
| Wowhead's lists change often | Each list carries its date. Updating one is a data change. |
| A long raid needs many pages of events | Only the listed spells are asked for. T001 measures the time and points. |
| Names in the log differ from the planner | Rows come from the log, so nobody is lost. The planner's name is only used to fill in a missing spec. |
| A game update changes the file | The reader skips lines it doesn't know, and says so if it finds no bosses. Warcraft Logs stays as the other way. |
| Buffs can't be read between bosses in a raid | T020 finds out before step 3 is built. If they can't, step 3 is dropped. |
| Another elixir is left out of the game's list | T015 lists every buff that was active but not in it, from the real file. |

## Complexity Tracking

No violations.
