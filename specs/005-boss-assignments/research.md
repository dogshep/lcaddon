# Research: Boss Assignments

Checked on 2026-12-27.

## What a job list must be able to hold

The tool ships without jobs, because Shep said on 2026-12-27 that the current raids don't need assignments. Public guides for those raids still show what kinds of jobs a raid can ask for:

| Kind of job | Example | What the framework needs |
| --- | --- | --- |
| Turns | Interrupt Shriek on Kathris the Haunted | Several people in order |
| Dispels | Remove curses on Sylvestris Dusksong | A need by type: magic, curse, poison or disease |
| Several tanks | Council of Thorns | One job for each target |
| Special | Kite the Druid of the Claw on Elder Minderel | A free name and a class need |
| Crowd control | "This person sheeps Moon" | A need and a raid mark |
| All night | Tremor Totem at Onyxia | A job without a boss or a need |

Sources: [oxm.gg's demo](https://oxm.gg/raid-planner), [WoWCalc](https://wowcalc.net/en/forever/guides/raids/hyjal-summit) and [Warcraft Tavern](https://www.warcrafttavern.com/forever/guides/onyxias-lair/). They disagree on several bosses, which is one more reason to leave the lists to officers.

## Who can do what

The tool needs a small list of abilities. The class list below follows Classic where no WoW Forever source was found, so **an officer must confirm it** (T004), as with the buff list.

Main source: [wow.gg's class utility guide](https://wow.gg/guides/wow-forever-class-group-utility).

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
- **No ready-made jobs**: every list starts empty and off.
- **Not chosen**: rules an officer builds from conditions, as oxm.gg's logic groups do. Picking one need from a list covers the examples found.

### Filling runs in the browser, in shared code

- **Why**: it answers at once and nothing is saved by accident. The server checks the result when it is saved.
- **How it picks**: a small matching that finds people for as many jobs as possible, then gives out second jobs. 40 people and 20 jobs on a boss take well under a tenth of a second.
- **Not chosen**: going through the jobs one by one. It can give the only interrupter a curse job and then leave the interrupt open.

### No separate "picked by hand" mark

Filling never touches a job that has someone, so the tool doesn't need to remember who picked them. **Clear jobs** is the deliberate way to start again.

### Jobs have their own saved record

Rosters and jobs are changed at different moments, and jobs may change while the roster is locked. Separate records keep one from blocking the other.

### Jobs go to Discord with the rosters

- **Why**: Shep suggested it, and officers then have one button. The jobs are a second message below the rosters, because Discord shrinks tall pictures. They are a picture like the rosters, so no list is too long.
- **Order**: after the first release. It builds on [roster posting](../007-roster-posting/plan.md), whose first real post is still to come.

### Each night keeps a copy of its job list

Old nights stay readable after a list changes. It also makes a job for one night only possible without anything extra.

## Compared with oxm.gg

It offers maps, positions, map steps, logic groups, WeakAura variants and a bot that posts one image per boss. The part Shep was excited about is the automatic filling. This plan takes that and leaves out the rest.
