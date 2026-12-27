import type { Raid, Rosters } from './types.ts';

const NAMES_SHOWN = 20;

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** Describes a roster change, such as "moved Moro from Raid 1 to Raid 2". Null if nothing changed. */
export function rosterChanges(
  before: Rosters,
  after: Rosters,
  raids: Raid[],
  nameOf: (id: string) => string,
): string | null {
  const people = (rosters: Rosters, raid: Raid) =>
    (rosters.slots[raid.id] ?? []).flatMap((slot, i) =>
      slot ? [{ id: slot.id, pinned: slot.pinned, group: Math.floor(i / 5) }] : [],
    );
  const count = (rosters: Rosters) => raids.reduce((n, r) => n + people(rosters, r).length, 0);
  if (count(before) === 0 && count(after) > 0) {
    const sizes = raids.map((r) => `${people(after, r).length} in ${r.name}`);
    return `saved the first rosters, with ${sizes.join(', ')}`;
  }
  const raidsWith = (rosters: Rosters, id: string) =>
    raids.filter((r) => people(rosters, r).some((p) => p.id === id)).map((r) => r.name);

  const everyone = new Set(
    [before, after].flatMap((x) => [
      ...raids.flatMap((r) => people(x, r).map((p) => p.id)),
      ...x.benched,
    ]),
  );
  /** People who changed in the same way share one part of the sentence. */
  const moves = new Map<string, string[]>();
  const add = (change: string, id: string) =>
    moves.set(change, [...(moves.get(change) ?? []), nameOf(id)]);
  for (const id of everyone) {
    const was = raidsWith(before, id);
    const is = raidsWith(after, id);
    const left = was.filter((x) => !is.includes(x)).join(' and ');
    const joined = is.filter((x) => !was.includes(x)).join(' and ');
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

  const differs = (
    raid: Raid,
    of: (p: { id: string; pinned: boolean; group: number }) => string,
  ) => {
    const stayed = new Set(people(before, raid).map((p) => p.id));
    const now = people(after, raid).filter((p) => stayed.has(p.id));
    const ids = new Set(now.map((p) => p.id));
    return !sameList(
      people(before, raid)
        .filter((p) => ids.has(p.id))
        .map(of),
      now.map(of),
    );
  };
  const regrouped = raids.filter((r) => differs(r, (p) => `${p.id}/${p.group}`));
  if (regrouped.length > 0) {
    parts.push(`changed the groups in ${regrouped.map((r) => r.name).join(' and ')}`);
  }
  if (raids.some((r) => differs(r, (p) => `${p.id}/${p.pinned}`)))
    parts.push('changed who is pinned');
  return parts.length > 0 ? parts.join('; ') : null;
}
