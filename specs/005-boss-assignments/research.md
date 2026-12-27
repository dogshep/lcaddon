# Research: Boss Assignments

Checked on 2026-12-27.

## What the raids need

Hyjal Summit went live on 9 December 2026, so public guides are young. They disagree on boss order, on names and on some mechanics. The lists below are a **starting point for an officer to correct**, not facts.

| Source | Used for |
| --- | --- |
| [oxm.gg's public demo](https://oxm.gg/raid-planner) | Which bosses need named people for interrupts, dispels, curses, kiting and similar |
| [WoWCalc's Hyjal guide](https://wowcalc.net/en/forever/guides/raids/hyjal-summit) | Second source for Hyjal |
| [MetaMMO's Hyjal guide](https://metammo.com/wow-forever/raids/hyjal-summit) | Third source, written from spell text |
| [Skycoach's Barrow Deeps guide](https://skycoach.gg/blog/wow-forever/articles/barrow-deeps-raid-guide) | Barrow Deeps |
| [Warcraft Tavern's Onyxia guide](https://www.warcrafttavern.com/forever/guides/onyxias-lair/) | Onyxia |
| [wow.gg's class utility guide](https://wow.gg/guides/wow-forever-class-group-utility) | Some class abilities |

No source covered crowd control on trash. Shep's example, "who sheeps what", most likely lives there, so officers need to supply those jobs.

## Starter job lists

"Two sources" means at least two of the sources above describe a mechanic that needs the job. Everything else rests on one.

### Hyjal Summit

Every boss also starts with "Main tank", "Second tank", "Heal the main tank" and "Heal the second tank" (one person each) unless noted.

| Boss | Extra jobs | Support |
| --- | --- | --- |
| Bandalar | Dispel Entangling Roots (magic, 2) | Two sources |
| Ancient of Decay | Cure Mycosis (disease, 3, in order) | Two sources |
| Time-Lost Battalion | Dispel Fel Kindling (magic, 2) | Two sources |
| Sylvestris Dusksong | Remove Ruination (curse, 3) | Two sources |
| Old Gloomlurker | None | |
| Gharalis the Abyssal | None | |
| Kathris the Haunted | Interrupt Shriek (3, in order); remove Tortured Mind (curse, 3); fear protection (1) | Two sources |
| Anara Chillwind | Dispel the tank (magic, 1); dispel marked players (magic, 2) | Two sources |
| Elder Minderel | Kite Druid of the Claw (1); remove Prismatic Affliction (curse, 3) | Two sources for the kite, one for the curse |
| Tracker Stillwind | None | |
| Council of Thorns | One tank and one healer for each of the four druids; interrupt Tranquility (2, in order); Tranquilizing Shot (1); cure Mass Insect Swarm (poison, 2) | Two sources for tanks and poison, one for the rest |
| Nythus the Dreambound | None. Sources disagree on what is needed | |
| The Wild King | Cure Malignancy (poison, 3); fear protection (2) | Two sources |

A raid has only 2 to 3 tanks, so the Council's fourth tank job may stay open. That is worth asking an officer about.

### Barrow Deeps

One source, so every line needs checking. The usual two tanks and two healers, plus:

- **Ravus and Darlissa**: slow or sheep players hit by Primal Attraction (2)
- **Umbrinoth**: dispel Mark of Doom (magic, 1); pick up Infernals and Imps (1)

### Onyxia's Lair

- Main tank; whelp and guard tanks (2)
- Heal the main tank (3)
- Fear Ward on the main tank (2, in order); Tremor Totem (2)

## Who can do what

The tool needs a small list of abilities. The class list below follows Classic where no WoW Forever source was found, so **an officer must confirm it** (T004), as with the buff list.

| Need | Who | WoW Forever source found |
| --- | --- | --- |
| Tank | Anyone signed up as a tank | Not needed |
| Heal | Anyone signed up as a healer | Not needed |
| Interrupt | Rogue, Shaman, Warrior, Mage. Warlock depends on the pet | Rogue, Shaman, Warlock |
| Remove magic | Priest, Paladin | Both |
| Remove curses | Mage, Druid | Both |
| Cure poison | Paladin, Shaman, Druid | Paladin |
| Cure disease | Priest, Paladin, Shaman | All |
| Sheep | Mage | Yes |
| Hibernate (beasts, dragonkin) | Druid | Yes |
| Banish (demons, elementals) | Warlock | Yes |
| Shackle (undead) | Priest | No |
| Trap | Hunter | Yes |
| Sap | Rogue | Yes |
| Fear protection | Priest (Fear Ward), Shaman (Tremor Totem) | Both |
| Tranquilizing Shot | Hunter | One mention |
| Kite or slow | Hunter, Mage | Both, in part |
| Battle resurrection | Druid | Yes |

## Decisions

### Officers edit job lists on the site

- **Why**: new raids come every 3 to 6 months and strategies change weekly. A list that lives only in code would need Claude or a developer for each change.
- **Starter lists stay in code** as data, like the raid list. The site uses them until an officer saves their own.
- **Not chosen**: rules an officer builds from conditions, as oxm.gg's logic groups do. Picking one need from a list covers the examples found.

### Filling runs in the browser, in shared code

- **Why**: it answers at once and nothing is saved by accident. The server checks the result when it is saved.
- **How it picks**: a small matching that finds people for as many jobs as possible, then gives out second jobs. 40 people and 20 jobs on a boss take well under a tenth of a second.
- **Not chosen**: going through the jobs one by one. It can give the only interrupter a curse job and then leave the interrupt open.

### No separate "picked by hand" mark

Filling never touches a job that has someone, so the tool doesn't need to remember who picked them. **Clear jobs** is the deliberate way to start again.

### Jobs have their own saved record

Rosters and jobs are changed at different moments, and jobs may change while the roster is locked. Separate records keep one from blocking the other.

### Each night keeps a copy of its job list

Old nights stay readable after a list changes. It also makes a job for one night only possible without anything extra.

## Compared with oxm.gg

It offers maps, positions, map steps, logic groups, WeakAura variants and a bot that posts one image per boss. The part Shep was excited about is the automatic filling. This plan takes that and leaves out the rest.
