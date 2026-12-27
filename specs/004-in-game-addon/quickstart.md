# Checks in the Game: In-Game Addon

## Before building (about 10 minutes, one officer)

Gargul must be up to date. No raid is needed.

1. Type `/gl groups`. Find where a roster can be imported or pasted, and take a screenshot of that window, including any example text it shows.
2. Paste these made-up lines there and take a screenshot of the result:

   ```text
   Moro Dawnhoof
   Sela Ashwind
   ```

3. Type `/dump select(4, GetBuildInfo())` and note the number.
4. Open a real softres.it sheet and check whether characters show a first and last name.

## Release 1: Copy for Gargul

1. Open a test night with saved rosters and one person who has not reserved. The planner lists them. Type their in-game name.
2. Copy Raid 1, paste it into Gargul, and compare all the groups.
3. Invite two or three guild members and sort. Both parts of their names must work.
4. Set loot again if the game changed it to Group Loot.

## Release 2: Last Call addon

1. Type `/lc check`. Every line should say ok.
2. Paste a night and choose Raid 2. Reload with `/reload`. Raid 2 is still chosen.
3. Delete the last line of the text and paste again. The addon refuses it and keeps the first night.
4. Join a group with two people on the roster and one who is not. The lists match.
5. Move someone to another group. The list follows within a second.
6. Fight something while the window is open. No errors appear.
