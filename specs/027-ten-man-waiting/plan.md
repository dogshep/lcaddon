# Implementation Plan: Who Has No 10-Player Spot This Week

**Branch**: `claude/project-thread-m5lkun` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

A rule in `shared` takes the week's 10-player nights and returns who has no spot. The server adds the result to what officers get for a 10-player night, and the **Signups** list shows it.

## Constitution Check

No new dependency, cost, stored record or step for raiders. It sits inside an existing list, as a closed line, so no control on the page moves.

## How it works

1. `shared/src/ten-man.ts`: the rule in FR-001 to FR-005, using `weekOf` and the name joining that attendance uses.
2. `api/src/nights/view.ts`: for officers, on an unfinished night with a 10-player raid, reads the signups and rosters of the week's 10-player nights.
3. `web/src/parts/TenManWaiting.tsx`: the closed line under **Missing** in the **Signups** list.
4. `docs/officer-guide.md` and `docs/roadmap.md`.

![The list, drawn as it would look](idea.png)
