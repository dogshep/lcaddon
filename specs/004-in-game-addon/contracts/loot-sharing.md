# Contract: Loot Sharing

What Last Call addons in the same raid send each other, so that anyone who has the addon can copy the
night's loot. All names are made up. Raiders see none of this, and nothing goes to chat.

```text
award;n-123;1;k3f9a1-1;1799201100;278932;Moro Dawnhoof;0
undone;n-123;1;k3f9a1-3
have;n-123;1;k3f9a1:12,p7c2d4:3
copied;n-123;1
```

Every message starts with its kind, the planner's night id and the raid number, as in the
[loot text](./loot-text.md).

| Message | Rest of the fields | Sent when |
| --- | --- | --- |
| `award` | Award id, time, item number, winner or `*disenchanted`, off-spec | The loot master awards something |
| `undone` | Award id | An award is taken back |
| `have` | For each loot master's code, how many `award` and `undone` facts this copy holds | Someone joins the raid, after each loading screen, and after each boss fight |
| `copied` | None | Someone copies the loot, and after answering a `have` if this copy knows that the loot was copied |

## Rules

- A message is at most 255 characters. The item name is left out, because the receiver's game knows it.
- Messages wait during a boss fight and are spaced out, because the game refuses them otherwise.
- When a `have` shows that someone holds fewer facts for a code, one addon that holds more sends that
  code again. Each waits a random few seconds and stays quiet if another answered first. The loot
  master does not have to be there.
- An award is known by its id, so receiving it again changes nothing. `undone` always wins, in any order.
- Messages count only from the Master Looter, the raid leader and assistants. Everyone else's are ignored.
- Unknown kinds are skipped, so an older addon keeps working beside a newer one.
