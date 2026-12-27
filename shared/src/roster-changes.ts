import type { Raid, Rosters } from './types.ts';

const NAMES_SHOWN = 20;

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** Someone whose raids differ. Both lists hold raid names, and one of them can be empty. */
export interface RaidMove {
  id: string;
  left: string[];
  joined: string[];
}

export interface RosterDiff {
  moves: RaidMove[];
  /** Raids where people who stayed are in another group. */
  regrouped: Raid[];
}

const peopleIn = (rosters: Rosters, raid: Raid) =>
  (rosters.slots[raid.id] ?? []).flatMap((slot, i) =>
    slot ? [{ id: slot.id, pinned: slot.pinned, group: Math.floor(i / 5) }] : [],
  );

/** Whether something about the people who stayed in a raid differs. */
function stayersDiffer(
  before: Rosters,
  after: Rosters,
  raid: Raid,
  of: (p: ReturnType<typeof peopleIn>[number]) => string,
) {
  const stayed = new Set(peopleIn(before, raid).map((p) => p.id));
  const now = peopleIn(after, raid).filter((p) => stayed.has(p.id));
  const ids = new Set(now.map((p) => p.id));
  return !sameList(
    peopleIn(before, raid)
      .filter((p) => ids.has(p.id))
      .map(of),
    now.map(of),
  );
}

/** Compares two rosters: who changed raid, and where groups changed. */
export function diffRosters(before: Rosters, after: Rosters, raids: Raid[]): RosterDiff {
  const raidsWith = (rosters: Rosters, id: string) =>
    raids.filter((r) => peopleIn(rosters, r).some((p) => p.id === id)).map((r) => r.name);
  const everyone = new Set(
    [before, after].flatMap((x) => raids.flatMap((r) => peopleIn(x, r).map((p) => p.id))),
  );
  const moves = [...everyone].flatMap((id) => {
    const was = raidsWith(before, id);
    const is = raidsWith(after, id);
    const left = was.filter((x) => !is.includes(x));
    const joined = is.filter((x) => !was.includes(x));
    return left.length + joined.length > 0 ? [{ id, left, joined }] : [];
  });
  return {
    moves,
    regrouped: raids.filter((r) => stayersDiffer(before, after, r, (p) => `${p.id}/${p.group}`)),
  };
}

/** Describes a roster change, such as "moved Moro from Raid 1 to Raid 2". Null if nothing changed. */
export function rosterChanges(
  before: Rosters,
  after: Rosters,
  raids: Raid[],
  nameOf: (id: string) => string,
): string | null {
  const count = (rosters: Rosters) => raids.reduce((n, r) => n + peopleIn(rosters, r).length, 0);
  if (count(before) === 0 && count(after) > 0) {
    const sizes = raids.map((r) => `${peopleIn(after, r).length} in ${r.name}`);
    return `saved the first rosters, with ${sizes.join(', ')}`;
  }
  const { moves: moved, regrouped } = diffRosters(before, after, raids);
  const moveOf = new Map(moved.map((m) => [m.id, m]));
  const everyone = new Set([...moveOf.keys(), ...before.benched, ...after.benched]);
  /** People who changed in the same way share one part of the sentence. */
  const moves = new Map<string, string[]>();
  const add = (change: string, id: string) =>
    moves.set(change, [...(moves.get(change) ?? []), nameOf(id)]);
  for (const id of everyone) {
    const left = moveOf.get(id)?.left.join(' and ');
    const joined = moveOf.get(id)?.joined.join(' and ');
    if (left && joined) add(`moved * from ${left} to ${joined}`, id);
    else if (joined) add(`put * in ${joined}`, id);
    else if (left) add(`took * out of ${left}`, id);
    const satOut = before.benched.includes(id);
    const sitsOut = after.benched.includes(id);
    if (sitsOut && !satOut && !left) add('marked * as sitting out', id);
    if (satOut && !sitsOut && !joined) add('let * back into splits', id);
  }
  let shown = 0;
  let hidden = 0;
  const parts: string[] = [];
  for (const [change, names] of moves) {
    const some = names.slice(0, NAMES_SHOWN - shown);
    shown += some.length;
    hidden += names.length - some.length;
    if (some.length > 0) parts.push(change.replace('*', () => some.join(', ')));
  }
  if (hidden > 0) parts.push(`changed ${hidden} more`);

  if (regrouped.length > 0) {
    parts.push(`changed the groups in ${regrouped.map((r) => r.name).join(' and ')}`);
  }
  if (raids.some((r) => stayersDiffer(before, after, r, (p) => `${p.id}/${p.pinned}`)))
    parts.push('changed who is pinned');
  return parts.length > 0 ? parts.join('; ') : null;
}
