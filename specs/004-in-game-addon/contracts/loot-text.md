# Contract: Loot Text

What **Copy loot** writes and the planner reads in 002 loot history. All names are made up.

```text
LASTCALL-LOOT;1
for;n-123;1
award;k3f9a1-1;1799201100;278932;Example Blade;Moro Dawnhoof;0
award;k3f9a1-2;1799201160;278992;Example Robe;*disenchanted;0
undone;k3f9a1-3
end;5
```

| Line | Fields after the first |
| --- | --- |
| `LASTCALL-LOOT` | Version of this format. Always the first line. |
| `for` | The planner's night id and raid number. Both are empty if no night was pasted. |
| `award` | Award id, time (Unix seconds, UTC), item number, item name, winner's full name or `*disenchanted`, off-spec `0` or `1` |
| `undone` | Id of an award that was taken back |
| `end` | How many lines come before this one |

## Rules

- Only the loot master's addon records an award. It makes the id once, so an award never has two ids.
- If the loot master changes, each one copies their own awards.
- A copy holds one night and raid. Awards from other nights have their own copy.
- The reader refuses a missing or wrong `end`, and skips line types it does not know.
- Semicolons, line breaks and `|` are removed from item names.
