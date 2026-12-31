# The addon on CurseForge

Officers can install and update the addon from CurseForge. This page has the text for its CurseForge
page and the steps to put it there.

## Put it there the first time

Done on 2026-12-27. The project number is 1910849.

1. On [CurseForge for authors](https://authors.curseforge.com), create a World of Warcraft addon
   project called **Last Call Raids**.
2. Use the summary and description below, and the guild's logo as a square picture of 400 by 400.
   Choose **All Rights Reserved** as the license, because this
   repository has none, and categories for raids and guilds.
3. Upload `LastCallRaids.zip` from the planner's site. Choose **Beta** and every WoW Forever
   version in the `## Interface` line of its `.toc` file (16001 is 1.60.1), and copy that version's part of [the changelog](../addon/CHANGELOG.md).
4. Submit it. CurseForge checks new projects by hand before they appear.

The CurseForge app only offers an addon once it has a file marked **Release**. Before that, people
can download the beta from its page.

## Set up uploads from GitHub

1. On the project's CurseForge page, find its project number. Add it to
   `addon/LastCallRaids/LastCallRaids.toc` as `## X-Curse-Project-ID: NUMBER` (done).
2. On CurseForge, make a token under [API tokens](https://authors.curseforge.com/#/settings/api-tokens).
3. In this repository on GitHub, open **Settings > Secrets and variables > Actions** and add the
   token as `CURSEFORGE_TOKEN`. Anyone who has it can upload files as you, so treat it like a password.

## Put a new version on CurseForge

Merging never uploads anything. Upload at most one version a week, after raid night, with that week's
changes together. Go sooner only if something is broken. New versions reach the planner's own download
first, so they can be tried there before raiders get them.

When it is time:

1. Check that `## Version` in the `.toc` file is higher than the newest version on CurseForge, and
   that [the changelog](../addon/CHANGELOG.md) has a part for it. CurseForge shows only that
   part, so it should list everything since the last upload.
2. On GitHub, open [Addon release](https://github.com/dogshep/lcaddon/actions/workflows/addon-release.yml),
   select **Run workflow**, keep the branch on `main`, and select the green **Run workflow** button.

That uploads the addon as it is on `main`. Versions below 1.0 are marked **Beta**, and later ones
**Release**. Running it twice uploads the same version twice.

## Summary

> Raid night from one paste: see who is missing, invite them, sort groups, set roles, hand out loot and post boss jobs.

## Description

Last Call Raids helps a raid leader get a raid ready in WoW Forever. You paste the raid night once,
and the addon compares it with the people in your group.

### What it does

- **Who is missing:** see who is missing, who is in the wrong group, and who is not on the roster.
- **Invites:** invite everyone who is missing with one button. The group turns into a raid once the
  first person joins.
- **Groups:** move everyone to their planned group with one button.
- **Roles:** give everyone their planned role with one button.
- **Master Looter:** make anyone in the raid the Master Looter, not only the leader.
- **Loot:** see who reserved an item, roll it out in raid chat and award it, right away or
  at the end of the raid. The addon keeps a list of items to trade and puts them in the trade window.
- **Boss jobs:** see who does what on each boss, and post it to raid chat with one button.

The addon never removes anyone from the raid and never accepts a trade. It only posts in chat when you
select **Post these jobs to raid chat**, when someone types `!ml` to ask who the Master Looter is, or when
the Master Looter rolls out or awards an item.

### Who it is for

It was made for the guild Last Call. The raid night comes from the guild's own raid planner, so the
addon does nothing useful without a paste from it. Only the people leading the raid need the addon.
Raiders install nothing.

### Commands

| Command | What it does |
| --- | --- |
| `/lc` or `/lcr` | Opens the window |
| `/lc ml First Last` | Makes that person the Master Looter. Without a name, it takes your target |
| `/lc loot` | Opens the Loot tab. `/lc loot test` tries a practice roll, and `/lc loot copy` copies the last raid's loot |
| `/lc check` | Tests if the addon works in this version of the game |

### Good to know

- This is a beta. Please leave a comment if something does not work.
- The loot part is new, so keep another loot addon ready on your first raid with it.
- The game does not allow moving people between groups during a fight.
- The code can be read at
  [github.com/dogshep/lcaddon](https://github.com/dogshep/lcaddon).
