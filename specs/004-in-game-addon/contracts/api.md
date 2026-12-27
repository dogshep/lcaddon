# Contract: API

One new route, for officers. Rosters and names already load with the night.

## `PUT /api/characters`

```json
{ "person": "a1b2c3", "name": "Moro Dawnhoof" }
```

- `person` is a signup's id. `name: null` forgets the officer's name, so softres.it's name is used again.
- The name is trimmed and may hold 2 to 48 characters. `;`, `|` and line breaks are refused.
- Replies like `PUT /api/matches`, and adds an activity entry such as "set Kev's in-game name to Kev Ironfoot".

The night view gains `characters: Record<string, string>` with officer-entered names, limited to people
in that night, for officers only.
