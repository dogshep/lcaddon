# Research: Loot History

Checked on 2026-12-27. "Seen" means it was read in public documentation or code. The award history was then checked against a real export from the guild (T001). The softres.it result has not been.

## What Gargul can export

Gargul has [a WoW Forever build](https://www.curseforge.com/wow/addons/gargul). It has two exports that fit.

### 1. The award history, with `/gl export`

- The usual format is comma-separated: `dateTime,character,itemID,offspec,id`. Seen in [JustaPoint's guide](https://justapoint.org/raid-night/import-end-of-raid-wins/).
- A WoW Forever guild's import tool, [changed in December 2026](https://github.com/bffs-wow/loot/pull/50), reads the same five columns, with WoW Forever item numbers. So the format works in this version of the game.
- According to [that guild's notes](https://github.com/bffs-wow/loot/pull/40), `dateTime` is only a day, and `id` can differ when two officers export the same award. JustaPoint shows a time as well, so the tool accepts both.
- Disenchanted items have `_disenchanted` as the character.
- The export window lists days to choose from, and its settings can change the format. Seen in [LootList+'s guide](https://www.getlootlist.com/docs/using-gargul).
- There are no item names, boss, raid or softres.it sheet in it.

**Checked on a real export from the guild**, 14 awards from one evening in December 2026:

- It has the same first line and five columns, dates without a time, and `0` or `1` for off-spec.
- Winners have a first and last name, and no realm.
- `id` has up to 23 digits, too many for a normal number in code. It must stay text.
- One day held loot from two raids. Several items drop from Onyxia, and another is named after a Hyjal Summit boss. The same person won items in both, so the winner alone doesn't tell which raid an item came from.
- It had no disenchanted items, so that part still rests on the public example.

### 2. The softres.it result

Gargul's current code can also export everything awarded under one softres.it sheet, made for an **Import Result** button on softres.it. Seen in [Gargul's code](https://github.com/papa-smurf/Gargul/blob/master/Classes/SoftRes.lua).

- It is zlib-compressed JSON in base64, with the sheet's ID and, for each award, the item number, winner, who awarded it, the exact time and the rolls.
- It is better for this tool: the exact time and sheet tell which night an award belongs to.
- It has no off-spec mark.
- **Unknown**: whether the released WoW Forever version has it, what a disenchanted item looks like, and whether softres.it's **Import Result** is live.

## Decisions

### Read both, and tell officers to use `/gl export`

- **Why**: `/gl export` is known to work in WoW Forever today. The softres.it result may become the better choice once T001 shows it in the guild's version.
- **Rejected**: only the softres.it result, because it may not be released. A custom Gargul format, because every loot master would have to set it up the same way.

### Paste on the raid night's page

- **Why**: the night already knows its raids, people and sheet, so the officer has nothing to choose. It works from any computer.
- **Rejected**: uploading Gargul's saved file. It is hard to find, only updates when the game closes or reloads, and holds more than loot.
- **Later**: if softres.it shows results in the data it already gives this tool, loot could arrive without pasting. The in-game addon (004) is the other route.

### Tell repeats apart by counting

The `id` can't be trusted and the date has no time. So for each person and item, the night keeps the larger count: what is saved, or what the new paste holds. Two officers' copies of one award stay one, and a real double drop in one export stays two.

- **Limit**: if two loot masters each gave the same person the same item on one night, only one is kept. That person can only be in one raid with one loot master, so it needs a hand correction only if the loot master changed mid-raid.

### Item names come with the raid's data

- Reserves already carry names. For the rest, a list of each raid's drops ships with the tool, as the constitution asks of game content. [ForeverDB](https://foreverdb.net/dungeon/2981-hyjal-summit) uses the same numbers as Gargul. Six items from the guild's export were found there by name, but its lists of what each raid drops are incomplete. So the list starts from there, and names and raids from the guild's softres.it sheets fill it in.
- An unknown number is shown as a number with a link, so a new raid never blocks saving.

### Loot history does not change splits

- **Why**: Shep chose it on 2026-12-27. The planner shows who won what, and splits stay as they are.
- **Rejected by Shep**: less competition for whoever waited longest for an item, or for whoever won the least overall.
- Awards keep the person, item and whether it was reserved, so this can be added later without entering anything again.
