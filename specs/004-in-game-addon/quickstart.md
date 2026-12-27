# Checks in the Game: In-Game Addon

## Before building (2 minutes, one officer)

1. Type `/dump select(4, GetBuildInfo())` and note the number.
2. Open a real softres.it sheet and check whether characters show a first and last name.

## Test build (one officer and two helpers)

Follow [Check a new game version](../../docs/addon.md#check-a-new-game-version). It covers group moves,
names during a fight, rolls and master loot. Invites are tested with the Invite button itself.

## Release 1: Raid

1. In the planner, type the in-game name of one person who has not reserved, then copy the night.
2. Paste it, choose Raid 2, and `/reload`. Raid 2 is still chosen.
3. Delete the last line of the text and paste again. The addon refuses it and keeps the first night.
4. Invite and sort a small group with one extra person. The extra stays, and the lists match.
5. Move someone by hand. The list follows within a second.

## Release 2: Loot

1. Run `/lc loot test` alone, and award the practice item.
2. In a small group with Master Looter on, roll out one item somebody reserved and one nobody did.
3. Award one from the body, and one from your bags by trading it. The item should appear in the trade window by itself. Try it with the winner opening the trade too.
4. Take one award back and roll it again.
5. Copy the loot and paste it on a test night, twice. Nothing is listed twice.
6. With a second person who has the addon, award an item, have them reload, and award another. They copy the loot, and it holds both.
7. On the first real raid, keep Gargul installed and switch to it if anything looks wrong.
