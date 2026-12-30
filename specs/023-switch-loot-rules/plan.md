# Implementation Plan: Switch Loot Rules After Posting

**Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

A night remembers that it uses MS > OS, and sets its sheet links aside. Everything that reads reserves already works for a night without a sheet, so little else changes. The server then edits the loot line of the signup and updates the roster post.

## Technical Context

**Language and tools**: TypeScript on Node.js 22 and React, tested with Vitest and Playwright. Nothing is added.

**Storage**: `Night` gets `msOs?: true` and `signupBehind?: true`. `Raid` gets `sheetAside?: string`. Saved nights stay as they are.

**Checked on 2026-12-30**: [Raid-Helper's API](https://raid-helper.xyz/documentation/api) has "Edit an event", `PATCH /api/v4/events/{id}`, with the server's key. It takes a `description`, and a `softres` object "that you want to be created".

**Not proven**: neither edit has been tried on a real signup, because the key is only on the live site. If a new sheet is refused, story 2 still offers another night's sheet or a pasted link.

## Constitution Check

| Principle | Result |
| --- | --- |
| I. Simple First | Pass. One item under **More**. The page keeps its layout. |
| II. Keep the Tools People Know | Pass. Reserves stay on softres.it and rolls stay in the game. |
| III. No Accounts for Raiders | Pass. |
| IV. Officers Decide | Pass. Nothing changes before an officer confirms. |
| V. Raid Night Must Not Break | Pass. The rule is saved even if Discord fails, and a link can be pasted. |
| VI. Public Code, Private Guild Data | Pass. Tests use made-up nights. |
| VII. Game Content Is Data | Pass. |

## How it works

1. **The rule**: `PUT nights/{id}/loot-rule` in a new `api/src/nights/loot-rule.ts`, for officers. To MS > OS, each raid's `sheetId` moves to `sheetAside`. Back, it returns. It saves with the version the officer saw.
2. **The signup**: `raid-helper-api.ts` gets an edit call. The server reads the event's text, replaces the line that starts with "Reserve your loot:" or "Loot:", and sends the text back. It only does this if the text links to this night's page.
3. **A new sheet**: the server first checks whether the signup already has one, and uses that. It is asked for before the rule is saved, so a refusal changes nothing.
4. **If Discord fails**: `signupBehind` is set before the edit and cleared after it. The line at the top of the page shows it to officers with **Try again**. Repeating a text edit is harmless.
5. **The roster post**: updated the way it already updates itself before a raid. If there is none, none is made.
6. **The page**: the header shows "Loot: MS > OS" in place of the softres.it link. The **Reserves** list says why it is empty. **Change raids** hides the sheet links on such a night.
7. **The addon**: no change. A night without a sheet already lets everyone roll.
8. **Gargul loot**: the check also accepts a sheet that was set aside.

## Risks

| Risk | Plan |
| --- | --- |
| Raid-Helper's edit drops something from the signup | The server sends only the text and the sheet. T011 tries it on a test night before a real one. |
| Raiders miss the change | The form reminds the officer to tell people in the thread. |
| The loot master's addon still has the old reserves | The form says to copy the night to the addon again, and to clear Gargul's reserves. |

## Complexity Tracking

No violations.
