# The Last Call Raids addon

The addon shows a raid leader who is missing, invites them, sorts the groups and sets everyone's role.
It also hands out loot, shows boss jobs and posts them to raid chat, and shows who isn't ready at a ready check.
Only officers need it. Raiders and pugs install nothing.
The loot part is new. Keep Gargul as the backup until it has worked on a raid night.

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

The version you are running shows in the bottom right corner of the window. After an update, restart the game
to be sure it is right.

The game's **Main Tank** mark is something else. Addons may not set it, so set it yourself in the game.

If the rosters or reserves change, copy and paste again.

To remove the night, select **Paste night**, then **Clear night**. Do it after **Copy loot**. The addon forgets
the night, your stand-ins and the roles you picked, and keeps the loot and boss kills it recorded. They show
again if you paste the same night.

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

The addon never removes anyone from the raid, and posts in chat only when you select **Post these jobs to raid chat** or
**Tell the raid**, someone asks `!ml`, or you roll out or award loot.

## Who is the Master Looter?

Anyone can type `!ml` in raid or party chat, also without the addon. The addon answers there with the Master
Looter's name. One person in the group needs version 0.4.6 or later. If several have it, only one answers, and
at most once every ten seconds. It can't answer during a boss fight, because the game blocks addon chat then.

## Ready check

When someone starts a ready check, a small list opens for the raid leader and assistants who have the addon.
Raiders need nothing.

| The list says | What it means |
| --- | --- |
| No flask, No food | They have none |
| No agility elixir, and so on | Their spec needs one and they have none. Any item the Consumes page counts will do |
| Runs out soon | A flask or food with less than 10 minutes left |
| Not sure | The game may hide this elixir from addons, so they may have it after all |
| Can't tell | They are offline or too far away, or the game hides their buffs |

The list is read again every few seconds, so names leave it as people drink. **Tell the raid** posts who is
missing something and what runs out soon to raid chat. "Not sure" and "Can't tell" are never posted. The addon
never posts by itself. A fight closes the list, and nothing is saved or sent to the planner.

Paste the night first. The specs come from it, and without it only flask and food are checked. You don't need a ready check to
look: select **Ready?** on the **Raid** tab, or type `/lc ready`. **At ready checks: on** at the bottom turns the automatic opening off.

This has not been tried in a raid yet. The game may not let addons read other people's buffs there.

## Loot

Only the Master Looter hands out loot, on the **Loot** tab. Paste the night first, because the reserves come
with it. To see how it works, type `/lc loot test`. That rolls out a made-up item, and posts and records nothing.

The tab lists the loot. **Settings** at the bottom right has the switches, each with a line saying what it does,
and **Back to loot** returns.

The top of the tab says whether the night is soft reserve (SR) or main spec over off-spec (MS > OS), and each item
says the same: **SR** with the names of those who reserved it, or **MS > OS** when everyone may roll. A roll shows
as SR, MS or OS.

**Keep all loot for the end** is on unless you turn it off, so a body empties into your bags when you open it. The
steps below start from the body with it off. With it on, start at **In your bags** when the raid is over.

1. Open the body. The tab opens by itself and lists what you can hand out, with who in the raid reserved it.
   While Gargul is on, it doesn't open by itself. You can change that with **Show the Loot tab** in **Settings**.
2. Select an item. If one person reserved it, select **Award** beside them.
3. Otherwise select **Start roll**. The addon posts the item to raid chat, and people have 20 seconds. If
   somebody reserved it, only they can roll. If nobody did, `/roll` is main spec and `/roll 99` is off-spec.
   Main spec always wins from off-spec, and only someone's first roll counts.
4. Select **Award** beside the winner. **Reroll the tie** appears when the best rolls are equal. **Someone else**
   gives it to anyone in the raid. **Disenchant** gives it to the Master Looter and records that nobody wanted it.

From an open body, the item goes straight to the winner. If you looted it first, it goes on the **To trade** list
with the time that is left. The addon opens the trade with the
winner right after you award an item from your bags, and puts their items in the window. If they are too far away,
you are in a fight or another trade is open, select **Trade** beside their name later.
Check them, then accept. The addon never accepts a trade.

**Undo** takes an award back, but not the item. Right after a boss the game blocks chat for a moment, and the
addon waits for that.

When the raid is over, select **Copy loot**, copy the text, and paste it on the night's page in the planner
under **Paste loot from Gargul**. Do it before you leave the game. Awards are saved in the game only when you log
out or type `/reload`, so a crash can lose them.

Use either Gargul or this tab for each item, not both.

### Who raided

From version 0.7.0, the addon also notes who is in the raid when a boss dies. Paste the night and choose your raid
before the first boss. It works for anyone who has the addon, not only the Master Looter, and also when you hand out loot with
Gargul. **Copy loot** and `/lc loot copy` include the names, and the planner reads them in **Finish night** under
**Fill in from the addon**. Your copy only knows the kills you were there for. If you missed some, someone else can
paste theirs too, and the planner adds them up.

### Handing out everything at the end

**Keep all loot for the end** is in **Settings** and is on from the start. Everything on a body goes to the
Master Looter's bags when they open it, and nothing is recorded yet. It stays as they set it, and only works while
they are the Master Looter and a night is pasted. If something doesn't fit in their bags, a line in chat says so.
Then roll and award from **In your bags** when the raid is over.

With the switch off, to hand out at the end, take the items with the game's own loot menu, not
with **Award**, because that records you as the winner. At the end, while everyone is still in the raid and Master Looter is still on, roll and award from
**In your bags**, then trade with each winner. What dropped first is at the top, and the list
shows how long each item can still be traded.

### Anyone can copy the loot

Copies of the addon in the raid share what was handed out, so any officer who has it can select **Copy loot**.
It needs no button. Someone who joins late or reloads gets what they missed, even if the Master Looter has left.
Nothing is sent during a boss fight, so it can take a moment afterwards. Only loot from the Master Looter, the
raid leader and assistants counts, so make officers assistants. Two people can paste the same loot, and the
planner lists it once.

If you leave the raid and nobody has copied the loot, a line in chat reminds you. `/lc loot copy` copies it, also
after you pasted another night.

### Send unreserved loot to one person

In **Settings**, the Master Looter can select **Choose** beside **Send unreserved loot to one person** and pick a person.
From then on, opening a body hands them everything that nobody on the reserve sheet reserved. It starts with
uncommon and rare items, and you can add epic ones. Legendary items are never sent. The items aren't recorded as
loot. It is off until you pick someone, which also turns **Keep all loot for the end** off, and turns off when you
leave the group.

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
   Pick someone who does not have the item yet, because the game refuses a second copy of a unique item.

Type `/reload` or log out afterwards, because the game saves the results only then. `/lc check copy`
shows them as text to copy.
