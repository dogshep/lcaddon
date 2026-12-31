# Research: Consumes without Warcraft Logs

Checked on 2026-12-31 with the combat log file of the Hyjal raid on 2026-12-29 (16 pulls, 13 of them kills,
20 raiders, 132 MB), read on Shep's computer. The same raid was already on the Consumes page from its Warcraft
Logs report, so the two could be compared. No names from it are in this repository.

## The file and the report agree

| What | Result |
| --- | --- |
| Pulls | The same 16, at the same seconds |
| Flasks, food and listed elixirs at the pull | The same number of people had each one on all 16 pulls, apart from the five elixirs below |
| Weapon oils and stones | The same. The file also shows both weapons of someone who holds two |
| Potions and runes used in the fight | Nearly the same. The file also has the ones drunk just before the pull, from their buffs |
| Speed | Under 2 seconds for the whole file in a simple script |

So most of what the page shows is right, and a file can replace a report.

## The game leaves some consumes out of its list

At each pull the game writes down every raider's buffs. On this night five elixirs were never in that list, even while they are
active. The rest of the log shows people drinking them and the buff ending later.

| Elixir | Raiders who had it at a pull, over 16 pulls | In the game's list |
| --- | --- | --- |
| Greater Mageblood Elixir | 224 | 0 |
| Greater Cleric's Elixir | 64 | 0 |
| Elixir of Minor Force | 64 | 0 |
| Elixir of Holy Power | 30 | 0 |
| Elixir of the Whale | 16 | 0 |

The first column follows each buff from when it starts to when it ends, for at most its hour.

**The page is wrong about these today.** It trusts the game's list, so it calls people missing who had the
elixir. On this raid's kills, 103 of the 150 **Required** elixirs it calls missing were there, and so were 120 of
the **Easy win** ones. This comes from the game's list, not from Warcraft Logs, so reading a file the same way
would repeat it.

**Which ones are left out changes.** Checked on 2026-12-31 in three older files as well:

- Arcane Elixir, Rumsey Rum Dark and the Natural flask that gives haste were also never listed, last seen on
  2026-12-17. Nobody used them on 2026-12-29.
- Until the evening of 2026-12-17, most of the new consumes and a few old ones were left out, such as the Natural
  flasks and the health elixirs. Between two pulls that evening the game began to list them.

So the game data holds each one with the time from which the game lists it. When the game lists more, that is where
to change it. Consumes nobody used in these files, such as Elixir of Cunning, are treated as listed.

## What a file has and lacks

- **Food has no name in it.** The list holds only numbers, and the log never says when someone eats. Every food
  also gives "Well Fed XP Boost" (1243969). In all four files it was there exactly when a food buff was.
- **Class is a number.** Nine numbers from 1482 to 1491 matched the nine classes.
- **Spec is not in it.** It has everyone's talent points, and Warcraft Logs works the spec out from those.
- **Boss names can differ.** The file says "Priestess of the Eclipse" where the report names one of its enemies.
- The game writes one file per login. The Warcraft Logs uploader can move old ones to a folder named
  `warcraftlogsarchive`.
- Someone must have logging on, in range of the raid. That is no different from Warcraft Logs.

## What an addon can see before the pull

| Topic | Finding | Source |
| --- | --- | --- |
| Reading a raider's buffs | `C_UnitAuras.GetAuraDataByIndex` exists in WoW Forever | [Wiki](https://warcraft.wiki.gg/wiki/API_C_UnitAuras.GetAuraDataByIndex) |
| Boss fights | Buffs are hidden from addons in fights. `C_Secrets.ShouldAurasBeSecret` says when | [Wiki](https://warcraft.wiki.gg/wiki/API:C_Secrets.ShouldAurasBeSecret), [another guild's notes](https://github.com/bffs-wow/assignments/pull/122) |
| Between fights, inside a raid | Reported to work, but the same notes call it "still a must-test". **Not tried by us** | The same notes |
| Another addon that does it | Method Raid Tools has a raid check for flasks and food with a WoW Forever version. Its code reads buffs this way and stops while they are hidden | [Its page](https://www.curseforge.com/wow/addons/method-raid-tools), and version 5355 on Shep's computer |
| Other people's weapon oils | Can't be seen. The game only tells an addon about its own player's weapons | [Another guild's notes](https://github.com/bffs-wow/assignments/pull/122) |
| Potions | Can't be seen, because they are used in the fight | |
| Watching the fight itself | The combat log is closed to addons | [Another author's notes](https://github.com/xIGBClutchIx/ForeverPlusPlus/blob/main/docs/forever-api.md) |

Not known: whether the five elixirs above are readable at a ready check. They are ordinary buffs on the raid
frames, so probably, but the first try has to show it.

## Compared

| | Ready check in the addon | Combat log file | Warcraft Logs, as today |
| --- | --- | --- | --- |
| When | Before the pull, while it can still be fixed | After the raid | After the raid |
| Flask, food, elixirs | Yes, if the try in a raid works | Yes, all of them | Yes, but not the five above |
| Weapon oils and stones | No | Yes | Yes |
| Potions | No | Yes | Yes |
| Needs | An officer with our addon | Someone who logged, at a computer | Someone who logged and uploaded, and their site up |

They answer different questions, so neither replaces the other.
