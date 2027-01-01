import { BUFFS } from '../game-data/buffs.ts';
import type { Person, Raid, Role, SplitRules } from '../types.ts';
import {
  bringsBuff,
  healerSpots,
  heldSpots,
  isImportant,
  mixesClasses,
  onlyHeals,
} from './notes.ts';

const ROLES: Role[] = ['tank', 'healer', 'melee', 'ranged'];

/** How much further apart the raids are than an uneven number makes them. */
const gap = (counts: number[]) => Math.max(0, Math.max(...counts) - Math.min(...counts) - 1);

/** Lower is better, and an earlier number always outweighs every later one. */
export type Score = number[];

export function compareScores(a: Score, b: Score): number {
  for (let i = 0; i < a.length; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Scores a split in the order set by FR-009. Weekly saves, pins and equal pug spots are fixed by
 * the splitter itself, so they never need a score.
 */
export function makeScorer(raids: Raid[], people: Person[], rules: SplitRules) {
  const buffs = raids.map((r) => BUFFS.filter((b) => r.targets.buffs.includes(b.id)));
  const items = people.map((p) => [...new Set(p.reserves.map((r) => r.itemId))]);
  const weights = new Map<number, number>();
  for (const p of people) {
    for (const r of p.reserves) {
      weights.set(r.itemId, isImportant(r.item, rules.importantItems) ? 3 : 1);
    }
  }
  // An alt may be weaker than the main, so it doesn't count.
  const anchors = people.flatMap((p, i) =>
    rules.anchors.includes(p.id) && !p.alt ? [{ i, role: p.role }] : [],
  );
  const kinds: ((role: Role | null) => boolean)[] = [
    () => true,
    (role) => role === 'tank',
    (role) => role === 'healer',
    (role) => role === 'melee' || role === 'ranged',
  ];
  const index = new Map(people.map((p, i) => [p.id, i]));
  const pairs = rules.pairs.flatMap((pair) => {
    const a = index.get(pair.a);
    const b = index.get(pair.b);
    return a === undefined || b === undefined ? [] : [{ a, b, together: pair.kind === 'together' }];
  });

  /** `home[i]` is the raid of person i, or -1. */
  return (home: number[]): Score => {
    let held = 0;
    let roles = 0;
    let alike = 0;
    let missing = 0;
    let loot = 0;
    const perRole = ROLES.map(() => raids.map(() => 0));
    raids.forEach((raid, r) => {
      const members = people.filter((_, i) => home[i] === r);
      const count = (role: Role) => members.filter((m) => m.role === role).length;
      ROLES.forEach((role, k) => {
        const row = perRole[k];
        if (row) row[r] = count(role);
      });
      const { tanks, healers } = raid.targets;
      const t = count('tank');
      const h = count('healer');
      // Every raid keeps its held spots, whatever else it gains by giving one up.
      held += Math.max(0, heldSpots(raid, 'tank') - t);
      held += Math.max(0, heldSpots(raid, 'healer') - h);
      // A missing tank or healer hurts more than a spare one.
      roles += 3 * (Math.max(0, tanks.min - t) + Math.max(0, healers.min - h));
      roles += Math.max(0, t - (tanks.max ?? raid.size));
      roles += Math.max(0, h - (healers.max ?? raid.size));
      // Two spare healers who can also play damage are better than one who can't.
      roles += people.length * Math.max(0, members.filter(onlyHeals).length - healerSpots(raid));
      if (mixesClasses(raid)) {
        for (const role of ['tank', 'healer'] as const) {
          const classes = members.flatMap((m) => (m.role === role ? (m.className ?? []) : []));
          alike += classes.length - new Set(classes).size;
        }
      }
      missing += (buffs[r] ?? []).filter((b) => !members.some((m) => bringsBuff(m, b))).length;
      const wanted = new Map<number, number>();
      people.forEach((_, i) => {
        if (home[i] !== r) return;
        for (const id of items[i] ?? []) wanted.set(id, (wanted.get(id) ?? 0) + 1);
      });
      for (const [id, n] of wanted) loot += ((n * (n - 1)) / 2) * (weights.get(id) ?? 1);
    });
    const uneven = perRole.reduce((sum, row) => sum + gap(row), 0);
    const anchored = kinds.reduce((sum, is) => {
      const counts = raids.map(
        (_, r) => anchors.filter((a) => home[a.i] === r && is(a.role)).length,
      );
      return sum + gap(counts);
    }, 0);
    const broken = pairs.filter(
      ({ a, b, together }) =>
        home[a] !== -1 && home[b] !== -1 && (home[a] === home[b]) !== together,
    ).length;
    return [held, roles, alike, missing, uneven, anchored, loot, broken];
  };
}
