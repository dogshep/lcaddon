# Implementation Plan: Raid Reviewer Role

**Branch**: `claude/project-thread-l903m8` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

Reviewers are kept in their own list, apart from officers. The server keeps treating them as a stranger, except on the few calls that name reviewers.

## Constitution Check

No new dependency, cost or account for raiders. Nothing on the raid page moves. **VODs** stays under **More**.

## How it works

1. **Storage**: a new `reviewers` record, shaped like the officer list. The officer list doesn't change. This is not a role field on an officer, because after a rollback to an older release, code that ignores the field would treat every reviewer link as a full officer link. Older code never reads a separate list, so reviewer links then give what anyone gets.
2. **Who is asking**: `whoIs` also looks in the reviewer list and says which list the link is on. The router sets `who` only for officers, so every existing `officer` call and every "is this an officer" check refuses reviewers without being touched. A reviewer is passed on separately.
3. **What reviewers get**: only these calls look for a reviewer.
   - `GET nights`: the list of raid nights.
   - `GET nights/{id}` and its refresh: what anyone gets, plus who raided, who filled in, and the VODs.
   - `GET consumes` and `GET consumes/{id}`: what anyone gets, plus the report links.
   - `GET loot`: night links.
4. **Officer count**: the checks for the last officer need no change, since reviewers are not on that list. A name can be on only one of the two lists, so the activity log stays clear.
   A reviewer link opens `/review`, not `/officer`, so the browser knows which pages to show without asking.
5. **Link use**: `whoIs` already notes the first use of each officer link each day. That moment also adds an activity entry, for reviewers too. The shared link has no such note yet, so it gets one.
6. **Pages**: the raid page shows **More** with VODs and **All raid nights** for a reviewer. Raid nights shows the list alone.

## Risk

A mistake could show a reviewer officer-only data. A test calls every route with a reviewer link and fails unless the route is on the short list above. Another compares the reviewer's raid night, field by field, with the public one.

## Project Structure

```text
api/src/auth/officer.ts    # reviewer list, whoIs
api/src/auth/officers.ts   # adding, replacing and removing reviewers
api/src/router.ts          # the reviewer calls
api/src/activity.ts        # link use entries
api/src/nights/view.ts     # the reviewer's raid night
web/src/parts/Officers.tsx # role choice in Settings
web/src/parts/Vods.tsx     # view only
web/src/parts/NightHeader.tsx, web/src/pages/RaidTools.tsx
```
