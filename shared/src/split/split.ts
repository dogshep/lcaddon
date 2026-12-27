import type { Person, Raid, Role, Rosters, Signup, Slots, SplitRules } from '../types.ts';
import { compareScores, makeScorer, type Score } from './score.ts';

const RESTARTS = 6;
const MAX_ROUNDS = 200;

/** Small repeatable random source, so the same data always gives the same split. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bench and Absence are never placed. */
export const canRaid = (p: Signup) =>
  p.status === 'going' || p.status === 'late' || p.status === 'tentative';

const statusRank = { going: 0, late: 1, tentative: 2, bench: 3, absent: 4 } as const;

/** Picks who plays when there are more people than spots, keeping roles covered. */
function pickPlayers(people: Person[], raids: Raid[], keep: Set<string>): Person[] {
  const spots = raids.reduce((sum, r) => sum + r.size, 0);
  const queue = [...people].sort(
    (a, b) =>
      Number(keep.has(b.id)) - Number(keep.has(a.id)) ||
      statusRank[a.status] - statusRank[b.status] ||
      a.order - b.order ||
      a.id.localeCompare(b.id),
  );
  if (queue.length <= spots) return queue;
  const need = (role: Role) =>
    role === 'tank' || role === 'healer'
      ? raids.reduce((n, r) => n + r.targets[role === 'tank' ? 'tanks' : 'healers'].min, 0)
      : 0;
  const picked = new Set(queue.filter((p) => keep.has(p.id)).map((p) => p.id));
  for (const role of ['tank', 'healer'] as const) {
    let have = queue.filter((p) => picked.has(p.id) && p.role === role).length;
    for (const p of queue) {
      if (have >= need(role) || picked.size >= spots) break;
      if (p.role === role && !picked.has(p.id)) {
        picked.add(p.id);
        have += 1;
      }
    }
  }
  for (const p of queue) {
    if (picked.size >= spots) break;
    picked.add(p.id);
  }
  return queue.filter((p) => picked.has(p.id));
}

/** Shares people out so open spots differ by at most one, unless pins make that impossible. */
function shareOut(total: number, raids: Raid[], fixed: number[]): number[] {
  const counts = [...fixed];
  for (let left = total - fixed.reduce((a, b) => a + b, 0); left > 0; left--) {
    let best = -1;
    raids.forEach((r, i) => {
      const open = r.size - (counts[i] ?? 0);
      if (open > 0 && (best < 0 || open > (raids[best]?.size ?? 0) - (counts[best] ?? 0))) best = i;
    });
    if (best < 0) break;
    counts[best] = (counts[best] ?? 0) + 1;
  }
  return counts;
}

/** Lays a raid out in groups of five: tanks and melee first, a healer in each group. */
export function arrange(members: Person[], size: number, pinned: Set<string>): Slots {
  const groups: string[][] = Array.from({ length: Math.ceil(size / 5) }, () => []);
  const used = Math.max(1, Math.ceil(members.length / 5));
  const place = (list: Person[], order: 'first' | 'spread') => {
    list.forEach((p, i) => {
      const from = order === 'spread' ? i % used : 0;
      for (let step = 0; step < groups.length; step++) {
        const group = groups[(from + step) % groups.length];
        if (group && group.length < 5) {
          group.push(p.id);
          return;
        }
      }
    });
  };
  const by = (role: Role | null) => members.filter((m) => m.role === role);
  place(by('healer'), 'spread');
  place([...by('tank'), ...by('melee'), ...by('ranged'), ...by(null)], 'first');
  const order = new Map(
    [...by('tank'), ...by('melee'), ...by('ranged'), ...by(null), ...by('healer')].map((m, i) => [
      m.id,
      i,
    ]),
  );
  return groups
    .flatMap((g) => {
      const sorted = [...g].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
      return Array.from({ length: 5 }, (_, i) => {
        const id = sorted[i];
        return id ? { id, pinned: pinned.has(id) } : null;
      });
    })
    .slice(0, size);
}

interface GroupInput {
  raids: Raid[];
  /** People for each raid, joined to that raid's own sheet. */
  peopleFor: (raid: Raid) => Person[];
  current: Rosters;
  rules: SplitRules;
}

function splitGroup({ raids, peopleFor, current, rules }: GroupInput): Record<string, Slots> {
  const first = raids[0];
  if (!first) return {};
  const benched = new Set(current.benched);
  const pinnedTo = new Map<string, number>();
  raids.forEach((raid, r) => {
    for (const slot of current.slots[raid.id] ?? []) if (slot?.pinned) pinnedTo.set(slot.id, r);
  });
  const available = peopleFor(first).filter((p) => canRaid(p) && !benched.has(p.id));
  const firm = available.filter((p) => p.status !== 'tentative').length;

  // Only open as many raids as the signups call for: 20 people make one 20-player raid.
  let wanted = 0;
  for (let room = 0; wanted < raids.length && (wanted === 0 || room < firm); wanted++) {
    room += raids[wanted]?.size ?? 0;
  }
  const lastPin = Math.max(
    -1,
    ...available.flatMap((p) => {
      const r = pinnedTo.get(p.id);
      return r === undefined ? [] : [r];
    }),
  );
  const open = raids.slice(0, Math.max(wanted, lastPin + 1));

  const people = pickPlayers(available, open, new Set(pinnedTo.keys()));
  const fixed = people.map((p) => pinnedTo.get(p.id) ?? -1);
  const quota = shareOut(
    people.length,
    open,
    open.map((_, r) => fixed.filter((f) => f === r).length),
  );
  const score = makeScorer(open, people, rules);
  const free = people.map((_, i) => i).filter((i) => fixed[i] === -1);

  let best: { home: number[]; score: Score } | null = null;
  for (let attempt = 0; attempt < RESTARTS; attempt++) {
    const random = seeded(attempt + 1);
    const deal = free
      .map((i) => ({ i, key: attempt === 0 ? 0 : random() }))
      .sort((a, b) => a.key - b.key || a.i - b.i)
      .map((d) => d.i);
    const roleOrder: (Role | null)[] = ['tank', 'healer', 'melee', 'ranged', null];
    const home = [...fixed];
    const filled = open.map((_, r) => fixed.filter((f) => f === r).length);
    let next = 0;
    for (const role of roleOrder) {
      for (const i of deal.filter((d) => (people[d]?.role ?? null) === role)) {
        for (let step = 0; step < open.length; step++) {
          const r = (next + step) % open.length;
          if ((filled[r] ?? 0) < (quota[r] ?? 0)) {
            home[i] = r;
            filled[r] = (filled[r] ?? 0) + 1;
            next = r + 1;
            break;
          }
        }
      }
    }
    let now = score(home);
    for (let round = 0; round < MAX_ROUNDS; round++) {
      let move: { a: number; b: number; score: Score } | null = null;
      for (let x = 0; x < free.length; x++) {
        for (let y = x + 1; y < free.length; y++) {
          const a = free[x] as number;
          const b = free[y] as number;
          const homeA = home[a] as number;
          const homeB = home[b] as number;
          if (homeA === homeB) continue;
          home[a] = homeB;
          home[b] = homeA;
          const trial = score(home);
          home[a] = homeA;
          home[b] = homeB;
          if (compareScores(trial, move?.score ?? now) < 0) move = { a, b, score: trial };
        }
      }
      if (!move) break;
      const swap = home[move.a] as number;
      home[move.a] = home[move.b] as number;
      home[move.b] = swap;
      now = move.score;
    }
    if (!best || compareScores(now, best.score) < 0) best = { home, score: now };
  }

  const pinned = new Set(pinnedTo.keys());
  return Object.fromEntries(
    raids.map((raid, r) => {
      const members = people.filter((_, i) => best?.home[i] === r);
      return [raid.id, arrange(members, raid.size, pinned)];
    }),
  );
}

/** Suggests rosters for a night. Raids that start together share people, so they split together. */
export function splitNight(
  raids: Raid[],
  peopleFor: (raid: Raid) => Person[],
  current: Rosters,
  rules: SplitRules,
): Rosters {
  const groups = new Map<string, Raid[]>();
  for (const raid of raids) {
    groups.set(raid.startTime, [...(groups.get(raid.startTime) ?? []), raid]);
  }
  const slots: Record<string, Slots> = {};
  for (const group of groups.values()) {
    Object.assign(slots, splitGroup({ raids: group, peopleFor, current, rules }));
  }
  return { slots, benched: current.benched };
}
