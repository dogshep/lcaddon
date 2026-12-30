# The Last Call Raids addon

The addon shows a raid leader who is missing, invites them, sorts the groups and sets everyone's role.
It also shows boss jobs and posts them to raid chat. Only officers need it. Raiders and pugs install nothing.
Loot comes later, so keep using Gargul for that.

## Install

1. Download [LastCallRaids.zip](https://icy-grass-0d0d21110.3.azurestaticapps.net/LastCallRaids.zip).
2. Unzip it into `World of Warcraft\_forever_\Interface\AddOns`. Afterwards there is a folder
   `AddOns\LastCallRaids` with `LastCallRaids.toc` directly inside it.
3. Restart the game. **Last Call Raids** is now in the AddOns list on the character screen.

To update, do the same and replace the old folder. Until version 0.3.0 the folder was called `LastCall`.
Delete that one if you have it.

## On raid night

1. In the planner, open the night and select **More**, then **Copy for addon**. Add the in-game names it asks for.
   People need both their first and last name. You enter each name once.
2. Select **Copy night**.
3. In the game, type `/lc` (or `/lcr`, if another addon uses `/lc`), select **Paste night**, press Ctrl+V, then **Read night**.
4. Choose the raid you are leading.
5. Select **Invite**. The addon turns the group into a raid once the first person joins. Select it
   again later, and only the people still missing are invited.
6. Select **Looter** above the groups, then the person who hands out loot. It
   can be anyone in the raid, not only the leader. The game starts a new group with Group Loot, so do
   this after inviting. You can also type `/lc ml` and their full name.
7. Select **Sort groups**. The game does not allow moves during a fight.
8. Select **Set roles**. Everyone on the roster gets the tank, healer or damage role from the planner,
   tanks first. The leader and assistants can do this, outside a fight. It never happens by itself.

To give someone another role, select them in the window and pick one. For someone who is not on the roster,
select **Role** beside their name. **Set roles** keeps what you picked, and every role that somebody
changed by hand after it was set. To go back, select the person and pick the role marked "planned".

The game's **Main Tank** mark is something else. Addons may not set it, so set it yourself in the game.

If the rosters or reserves change, copy and paste again.

The window shows the groups the way the planner made them. Point at a person to see their spec and more
about the note. Select a missing person to invite only them.

| The window shows | What it means |
| --- | --- |
| Red | Missing: on the roster, not in the group. The note says if the invite was declined or the person was not online |
| Yellow, "move to 3" | In the wrong group. **Sort groups** fixes these |
| Not on the roster | Pugs, or someone on another character. Select them, then the missing person they are |
| From the bench | Signed up without a spot, and in the group |
| "tank" or "healer" | In place, with that role in the game |
| No note | In place, nothing to do |
| Bench | Signed up without a spot. **Invite** asks one of them |

The addon never removes anyone from the raid, and posts in chat only when you select **Post these jobs to raid chat**
or someone asks `!ml`.

## Who is the Master Looter?

Anyone can type `!ml` in raid or party chat, also without the addon. The addon answers there with the Master
Looter's name. One person in the group needs version 0.4.6 or later. If several have it, only one answers, and
at most once every ten seconds. It can't answer during a boss fight, because the game blocks addon chat then.

## Boss jobs

If the raid has saved boss jobs in the planner, they come along with **Copy night**. Open the
**Boss jobs** tab and select a boss to see who does what, and who is not in the group. **Post these jobs to
raid chat** sends that boss's jobs. When the game does not let addons use chat, a box opens with the text to copy.

If you change jobs in the planner, save them, then copy and paste the night again.

## Check a new game version

After a big game patch, type `/lc check`. It prints a line for everything the addon needs, with ok or
FAILED. Then it keeps testing by itself for 8 hours, also after a `/reload`: names, chat, rolls, loot
and messages between copies of the addon, before, during and after each boss. It never rolls, loots or
trades for you, and it saves these results without filling your chat. `/lc check stop` ends it.

A FAILED line during a boss fight is expected for some of these, and is what the test is for.

These need you:

1. **Groups:** in a raid you lead with two others, outside a fight and with group 8 empty, type
   `/lc check groups`. It moves two people and puts them back, then makes someone else the Master Looter
   and gives it back to you.
2. **Sharing:** with another officer in the group who has the addon, type `/lc check share`.
3. **Trading:** type `/lc check trade` and the name of a cheap item in your bags, then open a trade. The
   addon puts the item in the window. It never accepts, so you can cancel.
4. **Handing out loot:** as Master Looter, open a body whose loot nobody needs. Then type
   `/lc check give` and a person's full name. This really gives them the first item it can.

Type `/reload` or log out afterwards, because the game saves the results only then. `/lc check copy`
shows them as text to copy.
