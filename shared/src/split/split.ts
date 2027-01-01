import {
  type Person,
  playerOf,
  type Raid,
  type Role,
  type Rosters,
  type SaveEntry,
  type Signup,
  type Slots,
  type SplitRules,
} from '../types.ts';
import { saveFor, saveState } from '../week.ts';
import { buffsShort, healerSpots, heldSpots, mixesClasses, onlyHeals } from './notes.ts';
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

export const statusRank = { going: 0, tentative: 1, late: 2, bench: 3, absent: 4 } as const;

/** Who gets a spot first when they compete for one. */
export const byTurn = (a: Signup, b: Signup) =>
  Number(a.alt ?? false) - Number(b.alt ?? false) ||
  statusRank[a.status] - statusRank[b.status] ||
  Number(b.missed ?? false) - Number(a.missed ?? false) ||
  a.order - b.order ||
  a.id.localeCompare(b.id);

/** Neither goes before the other except for having signed up first. */
export const sameTurn = (a: Signup, b: Signup) =>
  (a.alt ?? false) === (b.alt ?? false) && a.status === b.status && a.missed === b.missed;

/**
 * How many of these raids the signups call for: 20 people make one 20-player raid. Healers a raid
 * has no use for don't call for another one.
 */
export function raidsNeeded(people: Signup[], raids: Raid[]): number {
  const healers = people.filter(onlyHeals).length;
  let room = 0;
  let healing = 0;
  for (const [i, raid] of raids.entries()) {
    room += raid.size;
    healing += healerSpots(raid);
    if (people.length - healers + Math.min(healers, healing) <= room) return i + 1;
  }
  return raids.length;
}

/** Picks who plays when there are more people than spots, keeping roles and buffs covered. */
function pickPlayers(people: Person[], raids: Raid[], keep: Set<string>): Person[] {
  const spots = raids.reduce((sum, r) => sum + r.size, 0);
  const queue = [...people].sort(
    (a, b) => Number(keep.has(b.id)) - Number(keep.has(a.id)) || byTurn(a, b),
  );
  const need = (role: Role) =>
    role === 'tank' || role === 'healer'
      ? raids.reduce((n, r) => n + r.targets[role === 'tank' ? 'tanks' : 'healers'].min, 0)
      : 0;
  const picked = new Set(queue.filter((p) => keep.has(p.id)).map((p) => p.id));
  // Someone who can only heal waits while the raids have the healers they take.
  let healing = queue.filter((p) => picked.has(p.id) && onlyHeals(p)).length;
  const most = raids.reduce((sum, r) => sum + healerSpots(r), 0);
  const add = (p: Person) => {
    if (picked.has(p.id) || (onlyHeals(p) && healing >= most)) return false;
    if (onlyHeals(p)) healing += 1;
    picked.add(p.id);
    return true;
  };
  // Between people whose turn is the same, a missing buff counts for more than signing up first.
  const covering = (equal: Person[]) => {
    const here = queue.filter((p) => picked.has(p.id));
    const short = (p: Person) => buffsShort(raids, [...here, p]);
    return equal.reduce((best, p) => (short(p) < short(best) ? p : best));
  };
  // Where classes are mixed, each raid can take one of a class before anyone's is a second.
  const each = raids.every(mixesClasses) ? raids.length : Number.POSITIVE_INFINITY;
  for (const role of ['tank', 'healer'] as const) {
    const ofRole = () => queue.filter((p) => picked.has(p.id) && p.role === role);
    const isNew = (p: Person) => ofRole().filter((x) => x.className === p.className).length < each;
    let waiting = queue.filter((p) => p.role === role && !picked.has(p.id));
    while (ofRole().length < need(role) && picked.size < spots) {
      const first = waiting[0];
      if (!first) break;
      // A different class is worth passing over an earlier signup, but not a surer one.
      const equal = waiting.filter((p) => sameTurn(p, first));
      const fresh = equal.filter(isNew);
      const next = covering(fresh.length > 0 ? fresh : equal);
      waiting = waiting.filter((p) => p !== next);
      add(next);
    }
  }
  let rest = queue.filter((p) => !picked.has(p.id));
  while (picked.size < spots) {
    const first = rest[0];
    if (!first) break;
    const next = covering(rest.filter((p) => sameTurn(p, first)));
    rest = rest.filter((p) => p !== next);
    add(next);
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

/**
 * Stand-ins for the tanks and healers nobody signed up to be. They take a spot while the split is
 * worked out, which then shows as an open one.
 */
function standIns(people: Person[], raids: Raid[], tied: Map<string, number>): Person[] {
  const inRaid = raids.map((_, r) => people.filter((p) => tied.get(p.id) === r));
  const left = raids.map((raid, r) => raid.size - (inRaid[r]?.length ?? 0));
  return (['tank', 'healer'] as const).flatMap((role) => {
    let short = 0;
    for (const [r, raid] of raids.entries()) {
      const have = inRaid[r]?.filter((p) => p.role === role).length ?? 0;
      const here = Math.max(0, Math.min(heldSpots(raid, role) - have, left[r] ?? 0));
      left[r] = (left[r] ?? 0) - here;
      short += here;
    }
    const free = people.filter((p) => p.role === role && !tied.has(p.id)).length;
    return Array.from({ length: Math.max(0, short - free) }, (_, i): Person => {
      return {
        id: `open:${role}:${i}`,
        name: '',
        className: null,
        spec: null,
        role,
        status: 'going',
        order: 0,
        character: null,
        reserves: [],
      };
    });
  });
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
  saves: SaveEntry[];
}

/**
 * Works out who can join these raids and which raid they must be in, if any. A weekly save beats
 * a pin. Nobody is tied to a full raid, and a player brings one character at a time.
 */
function tiePeople({ raids, peopleFor, current, saves }: GroupInput) {
  const benched = new Set(current.benched);
  const pinned = new Map<string, number>();
  raids.forEach((raid, r) => {
    for (const slot of current.slots[raid.id] ?? []) if (slot?.pinned) pinned.set(slot.id, r);
  });
  const tied = new Map<string, number>();
  const candidates = (raids[0] ? peopleFor(raids[0]) : []).filter((p) => {
    if (!canRaid(p) || benched.has(p.id)) return false;
    const states = raids.map((raid) => saveState(saves, p, raid));
    let home = states.indexOf('here');
    if (home < 0 && states.includes('elsewhere')) {
      home = states.indexOf(null);
      if (home < 0) return false;
    }
    if (home < 0) home = pinned.get(p.id) ?? -1;
    if (home >= 0) tied.set(p.id, home);
    return true;
  });
  // Someone who might not come should not hold a spot, even in their own raid.
  const holds = (p: Person) => pinned.has(p.id) || (tied.has(p.id) && p.status !== 'tentative');
  candidates.sort(
    (a, b) =>
      Number(pinned.has(b.id)) - Number(pinned.has(a.id)) ||
      Number(holds(b)) - Number(holds(a)) ||
      byTurn(a, b),
  );
  const players = new Set<string>();
  const room = raids.map((r) => r.size);
  const available = candidates.filter((p) => {
    const home = tied.get(p.id);
    if (players.has(playerOf(p)) || (home !== undefined && (room[home] ?? 0) <= 0)) return false;
    players.add(playerOf(p));
    if (home !== undefined) room[home] = (room[home] ?? 0) - 1;
    return true;
  });
  return {
    available,
    tied,
    keep: new Set(available.filter(holds).map((p) => p.id)),
    pinned: new Set(pinned.keys()),
  };
}

function splitGroup(input: GroupInput): Record<string, Slots> {
  const { raids, rules } = input;
  const { available, tied, keep, pinned } = tiePeople(input);
  const wanted = raidsNeeded(
    available.filter((p) => p.status !== 'tentative'),
    raids,
  );
  const lastTie = Math.max(-1, ...available.map((p) => tied.get(p.id) ?? -1));
  const open = raids.slice(0, Math.max(wanted, lastTie + 1));

  const empty = standIns(available, open, tied);
  const isEmpty = new Set(empty.map((p) => p.id));
  const people = pickPlayers([...empty, ...available], open, new Set([...keep, ...isEmpty]));
  const fixed = people.map((p) => tied.get(p.id) ?? -1);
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

  return Object.fromEntries(
    raids.map((raid, r) => {
      const members = people.filter((p, i) => best?.home[i] === r && !isEmpty.has(p.id));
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
  saves: SaveEntry[] = [],
): Rosters {
  const groups = new Map<string, Raid[]>();
  for (const raid of raids) {
    groups.set(raid.startTime, [...(groups.get(raid.startTime) ?? []), raid]);
  }
  // A character can enter a raid once a week, so raids at other times tonight count as saves too.
  const tonight = (placed: Record<string, Slots>, only: (pinned: boolean) => boolean) =>
    raids.flatMap((raid) => {
      const people = new Map(peopleFor(raid).map((p) => [p.id, p]));
      return (placed[raid.id] ?? []).flatMap((slot) => {
        const person = slot && only(slot.pinned) ? people.get(slot.id) : undefined;
        return person ? [saveFor(person, raid, '')] : [];
      });
    });
  const pins = tonight(current.slots, (pinned) => pinned);
  const slots: Record<string, Slots> = {};
  for (const group of groups.values()) {
    const known = [...saves, ...pins, ...tonight(slots, () => true)];
    Object.assign(slots, splitGroup({ raids: group, peopleFor, current, rules, saves: known }));
  }
  return { slots, benched: current.benched };
}
