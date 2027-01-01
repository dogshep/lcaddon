import { describe, expect, it } from 'vitest';
import {
  keptOutTonight,
  type Role,
  type Signup,
  type SignupStatus,
  saveFor,
  splitNight,
  type WeekNight,
} from '../src/index.ts';
import { crowd, EMPTY, NO_RULES, raid } from './people.ts';

const DAYS = ['2027-01-04T01:00:00.000Z', '2027-01-05T01:00:00.000Z', '2027-01-06T01:00:00.000Z'];

interface Someone extends Signup {
  /** The nights they signed up for, such as "SM" for Sunday and Monday. */
  nights: string;
}

/** Made-up people with the nights they can come, signed up in this order. */
function group(...parts: [string, Partial<Record<Role, number>>][]): Someone[] {
  return parts.flatMap(([nights, counts], g) =>
    crowd(counts).map((p, i) => ({
      ...p,
      id: `${nights}${g}-${p.id}`,
      nights,
      order: g * 100 + i,
    })),
  );
}

const tens = (day: number, count = 1) =>
  Array.from({ length: count }, (_, i) => raid('barrow-deeps', `Group ${i + 1}`, DAYS[day]));

interface Options {
  letters?: string;
  raids?: number[];
  taken?: Record<string, Signup[]>;
  pinned?: string[];
  saves?: ReturnType<typeof saveFor>[];
}

/** Splits one night the way the planner does, and returns the ids in its raids. */
function split(people: Someone[], letter: string, options: Options = {}): string[] {
  const { letters = 'SM', raids = [], taken = {}, pinned = [], saves = [] } = options;
  const night = (l: string): WeekNight => ({
    id: l,
    startTime: DAYS[letters.indexOf(l)] ?? '',
    raids: tens(letters.indexOf(l), raids[letters.indexOf(l)]),
    people: people.filter((p) => p.nights.includes(l)),
    taken: taken[l] ?? [],
    settled: (taken[l] ?? []).length > 0,
    over: false,
  });
  const here = night(letter);
  const others = [...letters].filter((l) => l !== letter).map(night);
  const kept = keptOutTonight({ ...here, pinned: new Set(pinned), saves }, others);
  const first = here.raids[0];
  if (!first) throw new Error('No raid');
  const signups = here.people.map((p) => ({ ...p, character: null, reserves: [] }));
  const current = pinned.length
    ? { slots: { [first.id]: pinned.map((id) => ({ id, pinned: true })) }, benched: [] }
    : EMPTY;
  const { slots } = splitNight(here.raids, () => signups, current, NO_RULES, [
    ...saves,
    ...kept.map((p) => saveFor(p, { ...first, name: '' }, '')),
  ]);
  return Object.values(slots).flatMap((list) => list.flatMap((s) => (s ? [s.id] : [])));
}

const roles = (people: Someone[], ids: string[]) => {
  const count = (role: Role) => people.filter((p) => ids.includes(p.id) && p.role === role).length;
  return { tanks: count('tank'), healers: count('healer') };
};
const FULL = { tank: 2, healer: 2, melee: 3, ranged: 3 };

describe('sharing people over the nights of a week', () => {
  it('keeps tonight for people who can only come tonight', () => {
    // Those who can come on both nights signed up first.
    const people = group(['SM', FULL], ['S', FULL]);
    const sunday = split(people, 'S');
    expect(sunday).toHaveLength(10);
    expect(sunday.every((id) => id.startsWith('S1'))).toBe(true);
    expect(split(people, 'M').every((id) => id.startsWith('SM'))).toBe(true);
  });

  it('gives everyone a spot in 200 made-up weeks, each raid with its tanks and healers', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let week = 0; week < 200; week++) {
      const nights = [...'SSSSSSMMMM', ...Array(10).fill('SM')]
        .map((n) => ({ n, key: random() }))
        .sort((a, b) => a.key - b.key)
        .map((x) => x.n);
      const people = crowd({ tank: 4, healer: 4, melee: 6, ranged: 6 }).map((p, i) => ({
        ...p,
        nights: nights[i] as string,
        order: random(),
      }));
      const sunday = split(people, 'S');
      const taken = { S: people.filter((p) => sunday.includes(p.id)) };
      const monday = split(people, 'M', { taken });
      // A third healer who can only come that night has no spot to get. A third tank takes a damage
      // spot, and leaves a tank spot empty on the other night.
      const spare = ['healer', 'tank'].flatMap((role) =>
        ['S', 'M'].map((n) => people.filter((p) => p.role === role && p.nights === n).length - 2),
      );
      const possible = 20 - spare.reduce((sum, extra) => sum + Math.max(0, extra), 0);
      expect(new Set([...sunday, ...monday]).size).toBe(possible);
      // Without saving Sunday first, Monday comes out the same size.
      expect(split(people, 'M').filter((id) => sunday.includes(id))).toEqual([]);
      for (const [role, name] of [
        ['tank', 'tanks'],
        ['healer', 'healers'],
      ] as const) {
        const only = (n: string) => people.filter((p) => p.role === role && p.nights === n).length;
        if (only('S') > 2 || only('M') > 2) continue;
        expect([roles(people, sunday)[name], roles(people, monday)[name]]).toEqual([2, 2]);
      }
    }
  });

  it('shares tanks and healers before it counts heads', () => {
    // Eleven can only come Sunday, but the only spare healers can come on both nights.
    const people = group(
      ['S', { tank: 2, melee: 5, ranged: 4 }],
      ['SM', { healer: 4 }],
      ['M', { tank: 2, melee: 3, ranged: 3 }],
    );
    expect(roles(people, split(people, 'S'))).toEqual({ tanks: 2, healers: 2 });
    expect(roles(people, split(people, 'M'))).toEqual({ tanks: 2, healers: 2 });
  });

  it('puts whoever signed up for fewer nights first when both nights are full', () => {
    const people = group(['SM', { ranged: 6 }], ['S', FULL], ['M', FULL]);
    expect(split(people, 'S').some((id) => id.startsWith('SM'))).toBe(false);
    expect(split(people, 'M').some((id) => id.startsWith('SM'))).toBe(false);
  });

  it('leaves about as many open spots on each night', () => {
    const people = group(['SM', { tank: 4, healer: 4, melee: 3, ranged: 3 }]);
    expect(split(people, 'S')).toHaveLength(7);
    expect(split(people, 'M')).toHaveLength(7);
    expect(roles(people, split(people, 'S'))).toEqual({ tanks: 2, healers: 2 });
  });

  it('fills one night when that is all the signups call for', () => {
    const people = group(['SM', FULL]);
    expect(split(people, 'S')).toHaveLength(10);
    expect(split(people, 'M')).toEqual([]);
  });

  it('still gives people who can only come on the smaller night a spot there', () => {
    const people = group(['S', { tank: 1, melee: 4 }], ['M', { healer: 1, ranged: 3 }]);
    expect(split(people, 'S')).toHaveLength(5);
    expect(split(people, 'M')).toHaveLength(4);
  });

  it('counts Maybe on another night as no other night, and Maybe tonight as last in line', () => {
    const people = group(['S', FULL], ['SM', { ranged: 1 }]);
    const both = people.at(-1) as Someone;
    const late = people.find((p) => p.role === 'melee') as Someone;
    late.status = 'tentative' satisfies SignupStatus;
    // Monday has nobody else, so the one with both nights gets the Maybe's spot on Sunday.
    const sunday = split(people, 'S', { letters: 'S' });
    expect(sunday).toContain(both.id);
    expect(sunday).not.toContain(late.id);
  });

  it('leaves saved rosters alone and keeps pins', () => {
    const people = group(['SM', FULL], ['M', FULL]);
    const inSunday = people.slice(0, 4);
    const monday = split(people, 'M', { taken: { S: inSunday } });
    expect(monday.filter((id) => inSunday.some((p) => p.id === id))).toEqual([]);
    const pinned = [inSunday[0]?.id ?? ''];
    expect(split(people, 'M', { taken: { S: inSunday }, pinned })).toContain(pinned[0]);
  });

  it('gives second characters only the spots nobody needs', () => {
    const people = group(['SM', FULL], ['M', { tank: 2, healer: 2, ranged: 5 }]);
    const first = people[0] as Someone;
    const taken = { S: people.filter((p) => p.nights === 'SM') };
    // On Monday this person brings another class.
    const other = { ...first, className: 'Mage' as const, spec: 'Fire', role: 'ranged' as const };
    const list = people.map((p) => (p === first ? other : p));
    expect(split(list, 'M', { taken })).toContain(first.id);
    const crowded = [...list, ...group(['M', { melee: 1 }]).map((p) => ({ ...p, order: 999 }))];
    expect(split(crowded, 'M', { taken })).not.toContain(first.id);
  });

  it('works for three nights and for two raids on one night', () => {
    const people = group(['SMW', FULL], ['SM', FULL], ['S', FULL]);
    const all = ['S', 'M', 'W'].map((l) => split(people, l, { letters: 'SMW' }));
    expect(all.map((x) => x.length)).toEqual([10, 10, 10]);
    expect(new Set(all.flat()).size).toBe(30);
    const two = { raids: [2, 1] };
    const both = [split(people, 'S', two), split(people, 'M', two)];
    expect(both.map((x) => x.length)).toEqual([20, 10]);
    expect(new Set(both.flat()).size).toBe(30);
  });

  it('leaves out who already raided this week', () => {
    const people = group(['SM', FULL]);
    const [first] = people;
    const done = raid('barrow-deeps', 'Group 1, Sat Jan 2');
    const saves = first ? [saveFor(first, done, 'saturday')] : [];
    expect(split(people, 'S', { saves })).toHaveLength(9);
  });

  it('sends spare healers to the night that needs them, and never takes three', () => {
    const people = group(
      ['SM', { healer: 5 }],
      ['S', { tank: 2, melee: 6 }],
      ['M', { tank: 2, ranged: 5 }],
    );
    const nights = ['S', 'M'].map((l) => split(people, l));
    expect(nights.map((ids) => roles(people, ids).healers)).toEqual([2, 2]);
    expect(new Set(nights.flat()).size).toBe(19);
    const marked = people.map((p) =>
      p.id === 'SM0-healer-4' ? { ...p, damageToo: true as const } : p,
    );
    expect(new Set(['S', 'M'].flatMap((l) => split(marked, l))).size).toBe(20);
  });

  it('is quick for a busy week', () => {
    const people = group(['SMW', { tank: 6, healer: 8, melee: 16, ranged: 20 }]);
    const start = performance.now();
    split(people, 'S', { letters: 'SMW', raids: [2, 2, 2] });
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('puts tentative ahead of late when both nights are full', () => {
    const people = group(['S', { tank: 2, healer: 2, melee: 5 }], ['S', { ranged: 2 }]);
    const [late, maybe] = people.slice(-2) as [Someone, Someone];
    late.status = 'late';
    maybe.status = 'tentative';
    const sunday = split(people, 'S', { letters: 'S' });
    expect(sunday).toContain(maybe.id);
    const both = split(people, 'S');
    expect(both).toContain(maybe.id);
    expect(both).not.toContain(late.id);
  });

  it('mixes healer classes between nights when that leaves nobody behind', () => {
    const people = group(['SM', { tank: 4, healer: 4, melee: 6, ranged: 6 }]);
    const classes = ['Druid', 'Druid', 'Priest', 'Priest'] as const;
    for (const [i, p] of people.filter((x) => x.role === 'healer').entries()) {
      p.className = classes[i] ?? null;
    }
    for (const night of ['S', 'M']) {
      const playing = split(people, night);
      const healing = people.filter((p) => playing.includes(p.id) && p.role === 'healer');
      expect(healing.map((p) => p.className).sort()).toEqual(['Druid', 'Priest']);
    }
  });
});

describe('covering buffs over the nights of a week', () => {
  const warriors = (people: Someone[], ids: string[]) =>
    people.filter((p) => ids.includes(p.id) && p.className === 'Warrior').length;
  /** The same people with any warrior made a paladin. */
  const noWarriors = (people: Someone[]) => {
    for (const p of people) if (p.className === 'Warrior') p.className = 'Paladin';
    return people;
  };
  const toWarrior = (p: Someone) =>
    Object.assign(p, { className: 'Warrior', spec: 'Fury', role: 'melee' });

  it('gives each night a warrior when people with the same claim can trade', () => {
    const people = noWarriors(group(['SM', { tank: 4, healer: 4, ranged: 12 }]));
    // By signup order alone, the first and third damage would share a night.
    for (const i of [8, 10]) toWarrior(people[i] as Someone);
    for (const night of ['S', 'M']) expect(warriors(people, split(people, night))).toBe(1);
  });

  it('never leaves out someone who can only come that night for a buff', () => {
    const people = noWarriors(
      group(['S', { tank: 2, healer: 2, ranged: 6 }], ['SM', { ranged: 1 }]),
    );
    const last = people.at(-1) as Someone;
    toWarrior(last);
    expect(split(people, 'S')).not.toContain(last.id);
    expect(split(people, 'M')).toContain(last.id);
  });
});
