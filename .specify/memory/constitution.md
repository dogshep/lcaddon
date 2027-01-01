# Guild Raid Tool Constitution

## Core Principles

### I. Simple First
Everything about a raid night MUST be on one page. Warnings are always in view. Rosters
are always in view on a computer and one press away on a phone, and so is any other list.
The page's controls keep their place. A new feature goes into an existing list, the
**More** menu or its own page, never into a new section of the raid page without Shep's
yes. A feature that adds a step for raiders needs a stated reason. If two designs meet the need, the one with
fewer screens and settings wins.

### II. Keep the Tools People Know
Raiders sign up in Raid-Helper, reserve on softres.it and roll in the game with `/roll`.
This tool MUST NOT replace those or ask raiders to enter the same thing twice. Officers may
hand out loot with Gargul or with the guild's own addon, and loot from both MUST be accepted.

### III. No Accounts for Raiders
Raiders and pugs MUST NOT need an account, or need to link Discord, to view a raid
page or be placed in a raid. Officers use a private link. A Discord login for
officers may come later as an option.

### IV. Officers Decide
The tool suggests and officers make the final call. A suggestion MUST say why it falls
short, such as a missing healer or a contested item. The tool MUST NOT overwrite an
officer's change without asking.

### V. Raid Night Must Not Break
Other sites can change or go down. Every automatic import MUST have a manual way to do
the same job, and the page MUST keep showing the last good data with its age.

### VI. Public Code, Private Guild Data
The repository is public. Keys, officer links, rosters and exports MUST NOT be
committed. Tests and examples use made-up characters.

### VII. Game Content Is Data
Raids, sizes, bosses, items, classes and buffs MUST be data that can be updated without
rewriting the tool, because new raids arrive over time.

## Constraints

- Hosting runs on Azure and should cost no more than a few dollars a month.
- The tool serves one guild. Support for several guilds is out of scope.
- Any paid add-on, such as Raid-Helper Premium, needs Shep's approval first.

## Development Workflow

- New features and big changes follow GitHub Spec Kit: specify, clarify, plan, tasks, implement.
- No code for a new feature or big change is written until Shep has approved its spec, plan and
  tasks. Merging the plan's pull request counts as approval.
- Small changes, such as an icon, a button or a fix, need no written plan or approval round.
- Roster splitting and every import MUST have automated tests before release.
- Changes reach `main` through a pull request.

## Governance

This constitution wins over other project documents. A change to it needs a pull request
that says what changed and why. Versions follow MAJOR.MINOR.PATCH: a removed or reversed
principle is major, a new one is minor, and wording is a patch.

**Version**: 2.3.0 | **Ratified**: on merge of the first pull request | **Last Amended**: 2026-12-31
