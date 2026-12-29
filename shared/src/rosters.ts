import type { Raid, Rosters, Slots } from './types.ts';

/** Gives every raid a full set of spots, and drops raids that no longer exist. */
export function fitRosters(rosters: Rosters, raids: Raid[]): Rosters {
  const slots: Record<string, Slots> = {};
  for (const raid of raids) {
    const saved = rosters.slots[raid.id] ?? [];
    slots[raid.id] = Array.from({ length: raid.size }, (_, i) => saved[i] ?? null);
  }
  return { slots, benched: rosters.benched };
}

/** Rosters to start over with: every spot is open, and nobody is pinned or sitting out. */
export const clearRosters = (raids: Raid[]) => fitRosters({ slots: {}, benched: [] }, raids);

export const placedIds = (rosters: Rosters) =>
  new Set(Object.values(rosters.slots).flatMap((s) => s.flatMap((x) => (x ? [x.id] : []))));

/**
 * Puts a person in a spot. Whoever was there takes the person's old spot, or comes out.
 * People moved to another raid by hand are pinned, so the next split leaves them there.
 */
export function placePerson(
  rosters: Rosters,
  raids: Raid[],
  id: string,
  raidId: string,
  index: number,
): Rosters {
  const next = fitRosters(rosters, raids);
  const start = raids.find((r) => r.id === raidId)?.startTime;
  const target = next.slots[raidId];
  if (!target) return rosters;
  const occupant = target[index] ?? null;
  if (occupant?.id === id) return rosters;
  // Someone can be in raids at different times, but only in one at a time.
  const from = raids.find(
    (r) => r.startTime === start && next.slots[r.id]?.some((s) => s?.id === id),
  );
  const old = from ? next.slots[from.id] : undefined;
  const oldIndex = old?.findIndex((s) => s?.id === id) ?? -1;
  const sameRaid = from?.id === raidId;
  target[index] = { id, pinned: sameRaid ? (old?.[oldIndex]?.pinned ?? false) : true };
  if (old) {
    old[oldIndex] = occupant && { ...occupant, pinned: sameRaid ? occupant.pinned : true };
  }
  return { slots: next.slots, benched: next.benched.filter((b) => b !== id) };
}

/** Takes a person out of a raid. With no raid left, they sit out and later splits skip them. */
export function sitOut(rosters: Rosters, id: string, raidId: string | null): Rosters {
  const slots = Object.fromEntries(
    Object.entries(rosters.slots).map(([raid, list]) => [
      raid,
      raid === raidId ? list.map((s) => (s?.id === id ? null : s)) : list,
    ]),
  );
  const out = !placedIds({ slots, benched: [] }).has(id);
  return {
    slots,
    benched: out && !rosters.benched.includes(id) ? [...rosters.benched, id] : rosters.benched,
  };
}

/** Pins or unpins a person where they are: in a raid, or sitting out. */
export function togglePin(rosters: Rosters, id: string, raidId: string | null): Rosters {
  if (raidId === null) {
    return rosters.benched.includes(id)
      ? { ...rosters, benched: rosters.benched.filter((b) => b !== id) }
      : { ...rosters, benched: [...rosters.benched, id] };
  }
  const list = rosters.slots[raidId] ?? [];
  return {
    ...rosters,
    slots: {
      ...rosters.slots,
      [raidId]: list.map((s) => (s?.id === id ? { ...s, pinned: !s.pinned } : s)),
    },
  };
}
