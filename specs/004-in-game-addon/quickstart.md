# Checks in the Game: In-Game Addon

## Before building (2 minutes, one officer)

1. Type `/dump select(4, GetBuildInfo())` and note the number.
2. Open a real softres.it sheet and check whether characters show a first and last name.

## Test build (one officer and two helpers)

`/lc check` leads through these and prints ok or FAILED for each.

1. Invite both helpers, become a raid, and move one to another group and back.
2. Fight something, and read the group's names during the fight.
3. Have both helpers `/roll` and `/roll 99`. The full names must be recognized.
4. Set Master Looter, open a body with an uncommon item, and give it to a helper.

## Release 1: Raid

1. In the planner, type the in-game name of one person who has not reserved, then copy the night.
2. Paste it, choose Raid 2, and `/reload`. Raid 2 is still chosen.
3. Delete the last line of the text and paste again. The addon refuses it and keeps the first night.
4. Invite and sort a small group with one extra person. The extra stays, and the lists match.
5. Move someone by hand. The list follows within a second.

## Release 2: Loot

1. Run `/lc loot test` alone, and award the practice item.
2. In a small group with Master Looter on, roll out one item somebody reserved and one nobody did.
3. Award one from the body, and one from your bags by trading it.
4. Take one award back and roll it again.
5. Copy the loot and paste it on a test night, twice. Nothing is listed twice.
6. On the first real raid, keep Gargul installed and switch to it if anything looks wrong.
