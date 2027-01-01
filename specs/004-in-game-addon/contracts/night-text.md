# Contract: Night Text

What **Copy for addon** writes and the Last Call addon reads. All names are made up.

```text
LASTCALL;1
night;n-123;Hyjal Summit, Tue Jan 5;2027-01-05T23:15:00Z;sr
raid;1;Raid 1;20;abc123
in;1;1;Moro Dawnhoof;Druid;Guardian;tank
in;1;1;Sela Ashwind;Priest;Holy;healer
in;1;2;?Kev;Mage;Frost;ranged
job;1;Kathris;Interrupt Shriek;1;Skull;?Kev;Call your turn
job;1;Kathris;Interrupt Shriek;2;Skull;;Call your turn
raid;2;Raid 2;20;abc123
in;2;1;Tarn Oxblood;Warrior;Protection;tank
bench;Wisp Emberfall;Mage;Fire;ranged
sheet;abc123;2027-01-05T23:12:00Z
res;abc123;278932;Moro Dawnhoof
res;abc123;278932;Tarn Oxblood
end;14
```

| Line | Fields after the first |
| --- | --- |
| `LASTCALL` | Version of this format. Always the first line. |
| `night` | Night id, title, when it was copied (UTC), loot rule: `sr` or `msos`. Text copied before 0.8.0 has no rule |
| `raid` | Raid number, name, size, its softres.it sheet |
| `in` | Raid number, group, in-game name, class, spec, role |
| `bench` | In-game name, class, spec, role |
| `sheet` | Sheet id, when its reserves were last read (UTC) |
| `res` | Sheet id, item number, character that reserved it |
| `job` | Raid number, boss, job, turn, empty unless people take turns, raid mark, in-game name, instruction |
| `end` | How many lines come before this one |

## Rules

- Text is UTF-8. Lines end with a line feed, and the reader accepts Windows line endings and blank lines at the end.
- The writer removes semicolons, line breaks and `|` from every value.
- A name starting with `?` is a signup name or only a first name, because the full in-game name is not known. The addon shows it and never invites it.
- `bench` lists everyone who signed up and has no spot.
- `res` lines hold the whole sheet, pugs included. The addon shows only people who are in the group.
- A `job` line holds one person, so a job shared by three people has three lines. An empty boss means all night, an empty name means nobody has the job yet, and place, mark and instruction may be empty. Job names hold up to 60 characters and instructions up to 120.
- Unknown class, spec or role is left empty. Open spots are not written: the size minus the people is the number of pugs.
- The reader skips line types it does not know and ignores extra fields at the end of a line.
- The reader refuses a missing `end`, a wrong count, or a higher version, and says "Update the addon" for the last one.
- The version goes up only when an old reader would misread the text. New line types do not count.
- It never contains Discord IDs, notes or links.
