import { describe, expect, it } from 'vitest';
import {
  type Person,
  pugNeeds,
  type Raid,
  type Rosters,
  raidNotes,
  type SaveEntry,
  saveFor,
  splitNight,
} from '../src/index.ts';
import { crowd, EMPTY, ids, NO_RULES, raid, reserve, twoHyjals } from './people.ts';

const members = (people: Person[], list: string[]) => people.filter((p) => list.includes(p.id));

describe('splitting two 20-player raids', () => {
  it('makes one raid from 20 people', () => {
    const people = crowd({ tank: 2, healer: 4, melee: 7, ranged: 7 });
    const result = splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    expect(ids(result, 'r1')).toHaveLength(20);
    expect(ids(result, 'r2')).toHaveLength(0);
  });

  it('splits 28 people evenly with 6 open spots each', () => {
    const people = crowd({ tank: 4, healer: 8, melee: 8, ranged: 8 });
    const raids = twoHyjals();
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    for (const r of raids) {
      const notes = raidNotes(r, members(people, ids(result, r.id)));
      expect(notes.open).toBe(6);
      expect(notes.counts.tank).toBe(2);
      expect(notes.counts.healer).toBe(4);
      expect(pugNeeds(notes)).toEqual(['6 damage']);
    }
  });

  it('keeps open spots within one of each other for 39 people', () => {
    const people = crowd({ tank: 5, healer: 9, melee: 12, ranged: 13 });
    const result = splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    const sizes = [ids(result, 'r1').length, ids(result, 'r2').length].sort();
    expect(sizes).toEqual([19, 20]);
  });

  it('benches 5 of 45 people but keeps the tanks and healers it needs', () => {
    // Tanks and healers signed up last, so a plain queue would bench them.
    const people = crowd({ melee: 16, ranged: 17, healer: 8, tank: 4 });
    const result = splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    const placed = [...ids(result, 'r1'), ...ids(result, 'r2')];
    expect(new Set(placed).size).toBe(40);
    expect(placed.filter((id) => id.startsWith('tank'))).toHaveLength(4);
    expect(placed.filter((id) => id.startsWith('healer'))).toHaveLength(8);
  });

  it('spreads four people who want the same item two and two', () => {
    const people = crowd({ tank: 4, healer: 8, melee: 10, ranged: 10 });
    for (const i of [0, 2, 4, 6]) people[12 + i]?.reserves.push(reserve(1));
    const result = splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    const wanting = (id: string) =>
      members(people, ids(result, id)).filter((p) => p.reserves.length > 0).length;
    expect([wanting('r1'), wanting('r2')]).toEqual([2, 2]);
  });

  it('spreads important items first when both cannot be spread', () => {
    const people = crowd({ tank: 4, healer: 8, melee: 10, ranged: 10 });
    const [a, b, c] = people.filter((p) => p.role === 'ranged');
    a?.reserves.push(reserve(1, 'Boots of the Sentinel'), reserve(2, 'Plain Ring'));
    b?.reserves.push(reserve(1, 'Boots of the Sentinel'), reserve(3, 'Plain Cloak'));
    c?.reserves.push(reserve(2, 'Plain Ring'), reserve(3, 'Plain Cloak'));
    const rules = { importantItems: ['of the sentinel'], pairs: [], anchors: [] };
    const result = splitNight(twoHyjals(), () => people, EMPTY, rules);
    expect(ids(result, 'r1').includes(a?.id ?? '')).not.toBe(
      ids(result, 'r1').includes(b?.id ?? ''),
    );
  });

  it('puts balance ahead of loot', () => {
    const people = crowd({ tank: 4, healer: 8, melee: 10, ranged: 10 });
    // Two tanks and two healers in each raid cannot all avoid each other's items.
    for (const p of people)
      if (p.role === 'tank' || p.role === 'healer') p.reserves.push(reserve(9));
    const raids = twoHyjals();
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    for (const r of raids) {
      const notes = raidNotes(r, members(people, ids(result, r.id)));
      expect([notes.counts.tank, notes.counts.healer]).toEqual([2, 4]);
    }
  });

  it('names what a raid lacks', () => {
    const people = crowd({ tank: 1, healer: 3, melee: 10, ranged: 10 });
    const raids = twoHyjals();
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    const notes = raids.map((r) => raidNotes(r, members(people, ids(result, r.id))));
    expect(notes.reduce((n, x) => n + x.tanksShort, 0)).toBe(3);
    expect(notes.reduce((n, x) => n + x.healersShort, 0)).toBe(5);
  });

  it('covers buffs in both raids when enough people bring them', () => {
    const people = crowd({ tank: 6, healer: 10, melee: 12, ranged: 12 });
    // The crowd has one Marksmanship hunter, so make a second one.
    const mage = people.find((p) => p.spec === 'Fire') as Person;
    Object.assign(mage, { className: 'Hunter', spec: 'Marksmanship' });
    const raids = twoHyjals();
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    for (const r of raids) {
      expect(raidNotes(r, members(people, ids(result, r.id))).missingBuffs).toEqual([]);
    }
  });

  it('gives the same answer for the same data', () => {
    const people = crowd({ tank: 5, healer: 9, melee: 11, ranged: 11 });
    people.forEach((p, i) => {
      p.reserves.push(reserve(i % 6));
    });
    const run = () => splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    expect(run()).toEqual(run());
  });

  it('keeps pinned people in place and benched people out', () => {
    const people = crowd({ tank: 4, healer: 8, melee: 10, ranged: 10 });
    const current = {
      slots: {
        r2: [
          { id: 'tank-0', pinned: true },
          { id: 'tank-1', pinned: true },
        ],
      },
      benched: ['melee-3'],
    };
    const result = splitNight(twoHyjals(), () => people, current, NO_RULES);
    expect(ids(result, 'r2')).toEqual(expect.arrayContaining(['tank-0', 'tank-1']));
    expect([...ids(result, 'r1'), ...ids(result, 'r2')]).not.toContain('melee-3');
  });

  it('follows keep-together and keep-apart pairs', () => {
    const people = crowd({ tank: 4, healer: 8, melee: 10, ranged: 10 });
    const rules = {
      ...NO_RULES,
      pairs: [
        { a: 'melee-0', b: 'melee-1', kind: 'together' as const },
        { a: 'ranged-0', b: 'ranged-1', kind: 'apart' as const },
      ],
    };
    const r1 = ids(
      splitNight(twoHyjals(), () => people, EMPTY, rules),
      'r1',
    );
    expect(r1.includes('melee-0')).toBe(r1.includes('melee-1'));
    expect(r1.includes('ranged-0')).not.toBe(r1.includes('ranged-1'));
  });

  it('uses tentative people only for open spots, and never bench or absence', () => {
    const people = crowd({ tank: 2, healer: 4, melee: 7, ranged: 8 });
    const last = people.at(-1) as Person;
    last.status = 'tentative';
    const other = people.at(-2) as Person;
    other.status = 'absent';
    const result = splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    expect(ids(result, 'r1')).toHaveLength(20);
    expect(ids(result, 'r1')).not.toContain(other.id);
    expect(ids(result, 'r2')).toHaveLength(0);
  });

  it('stays fast for 45 people', () => {
    const people = crowd({ tank: 5, healer: 10, melee: 15, ranged: 15 });
    people.forEach((p, i) => {
      p.reserves.push(reserve(i % 9), reserve(20 + (i % 7)));
    });
    const started = performance.now();
    splitNight(twoHyjals(), () => people, EMPTY, NO_RULES);
    expect(performance.now() - started).toBeLessThan(10_000);
  });
});

describe('spreading anchors', () => {
  const split = (people: Person[], anchors: string[], current = EMPTY, saves: SaveEntry[] = []) =>
    splitNight(twoHyjals(), () => people, current, { ...NO_RULES, anchors }, saves);
  /** How many of these people are in each raid. */
  const inRaids = (result: Rosters, who: string[]) =>
    ['r1', 'r2'].map((r) => ids(result, r).filter((id) => who.includes(id)).length);
  const night = () => crowd({ tank: 4, healer: 8, melee: 8, ranged: 8 });
  /** Pairs who end up together unless something spreads them. */
  const together = (role: string, n: number) => {
    const first = ids(split(night(), []), 'r1').filter((id) => id.startsWith(role));
    return first.slice(0, n);
  };

  it('shares them evenly, in total and by role', () => {
    const tanks = together('tank', 2);
    const healers = together('healer', 2);
    const damage = together('melee', 4);
    const everyone = [...tanks, ...healers, ...damage];
    expect(everyone).toHaveLength(8);
    const result = split(night(), everyone);
    expect(inRaids(result, everyone)).toEqual([4, 4]);
    expect(inRaids(result, tanks)).toEqual([1, 1]);
    expect(inRaids(result, healers)).toEqual([1, 1]);
    expect(inRaids(result, damage)).toEqual([2, 2]);
  });

  it('evens out the total when every role has an odd number', () => {
    const odd = [...together('tank', 1), ...together('healer', 1)];
    expect(inRaids(split(night(), odd), odd)).toEqual([1, 1]);
  });

  /** Two people whom loot alone puts in one raid, as each competes with the same two others. */
  const PAIR = ['ranged-0', 'ranged-1'];
  const lootNight = () => {
    const people = night();
    const wants = {
      'ranged-0': [1, 2],
      'ranged-1': [3, 4],
      'ranged-2': [1, 3],
      'ranged-3': [2, 4],
    };
    for (const [id, items] of Object.entries(wants)) {
      people.find((p) => p.id === id)?.reserves.push(...items.map((i) => reserve(i)));
    }
    return people;
  };

  it('comes before loot', () => {
    expect(inRaids(split(lootNight(), []), PAIR)).toContain(2);
    expect(inRaids(split(lootNight(), PAIR), PAIR)).toEqual([1, 1]);
  });

  it('comes after tank numbers', () => {
    const people = night();
    const damage = ['melee-0', 'melee-1', 'melee-2', 'melee-3'];
    const tanks = people.filter((p) => p.role === 'tank').map((p) => p.id);
    // One tank fewer beside the pinned anchors would even out the anchors.
    const current = { slots: { r1: damage.map((id) => ({ id, pinned: true })) }, benched: [] };
    expect(inRaids(split(people, [...damage, ...tanks], current), tanks)).toEqual([2, 2]);
  });

  it('works around people who are pinned or saved', () => {
    const [a = '', b = ''] = together('melee', 2);
    const others = together('ranged', 2);
    const current = { slots: { r1: [{ id: a, pinned: true }] }, benched: [] };
    const people = night();
    const saved = people.find((p) => p.id === b) as Person;
    const [first] = twoHyjals();
    if (!first) throw new Error('No raid');
    const result = split(people, [a, b, ...others], current, [saveFor(saved, first, 'tue')]);
    expect(ids(result, 'r1')).toEqual(expect.arrayContaining([a, b]));
    expect(inRaids(result, others)).toEqual([0, 2]);
  });

  it('leaves out alts', () => {
    const people = lootNight().map((p) => (PAIR.includes(p.id) ? { ...p, alt: true } : p));
    expect(inRaids(split(people, PAIR), PAIR)).toContain(2);
  });

  it('gives nobody a spot they would not have had', () => {
    const people = crowd({ tank: 5, healer: 10, melee: 15, ranged: 15 });
    const placed = (anchors: string[]) => {
      const result = split(people, anchors);
      return [...ids(result, 'r1'), ...ids(result, 'r2')].sort();
    };
    const without = placed([]);
    const out = people.filter((p) => !without.includes(p.id)).map((p) => p.id);
    expect(out).toHaveLength(5);
    expect(placed(out)).toEqual(without);
  });
});

describe('other raids', () => {
  it('fills three 10-player raids from 28 people and leaves the fourth empty', () => {
    const people = crowd({ tank: 6, healer: 6, melee: 8, ranged: 8 });
    const raids = ['a', 'b', 'c', 'd'].map((id) => raid('barrow-deeps', id));
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    expect(raids.map((r) => ids(result, r.id).length)).toEqual([10, 9, 9, 0]);
  });

  describe('healers in a 10-player raid', () => {
    const healers = (list: Person[], ids: (string | undefined)[]) =>
      list.filter((p) => p.role === 'healer' && ids.includes(p.id));
    const damageToo = (list: Person[], n: number) => {
      const marked = new Set(
        list
          .filter((p) => p.role === 'healer')
          .slice(-n)
          .map((p) => p.id),
      );
      return list.map((p) => (marked.has(p.id) ? { ...p, damageToo: true as const } : p));
    };
    const inside = (list: Person[], raids: Raid[], current = EMPTY) => {
      const { slots } = splitNight(raids, () => list, current, NO_RULES);
      return raids.map((r) =>
        healers(
          list,
          (slots[r.id] ?? []).map((s) => s?.id),
        ),
      );
    };
    const one = [raid('barrow-deeps', 'a')];

    it('are never more than two, even with spots open', () => {
      expect(inside(crowd({ tank: 2, healer: 4, melee: 2 }), one)[0]).toHaveLength(2);
      expect(inside(crowd({ healer: 5, tank: 2, melee: 9 }), one)[0]).toHaveLength(2);
    });

    it('can be three when one can also play damage', () => {
      const list = damageToo(crowd({ tank: 2, healer: 4, melee: 3 }), 1);
      const [found = []] = inside(list, one);
      expect(found).toHaveLength(3);
      expect(found.filter((p) => !p.damageToo)).toHaveLength(2);
    });

    it('are shared so that no raid has three who can only heal', () => {
      const list = damageToo(crowd({ tank: 4, healer: 7, melee: 5, ranged: 4 }), 3);
      const found = inside(list, [raid('barrow-deeps', 'a'), raid('barrow-deeps', 'b')]);
      expect(found.flat()).toHaveLength(7);
      expect(found.map((x) => x.filter((p) => !p.damageToo).length)).toEqual([2, 2]);
    });

    it('do not open a second raid just for themselves', () => {
      const list = crowd({ tank: 2, healer: 5, melee: 5 });
      const found = inside(list, [raid('barrow-deeps', 'a'), raid('barrow-deeps', 'b')]);
      expect(found.map((x) => x.length)).toEqual([2, 0]);
    });

    it('stay when an officer pinned them', () => {
      const list = crowd({ tank: 2, healer: 3, melee: 5 });
      const slots = {
        a: healers(
          list,
          list.map((p) => p.id),
        ).map(({ id }) => ({ id, pinned: true })),
      };
      expect(inside(list, one, { slots, benched: [] })[0]).toHaveLength(3);
    });

    it('can be more in a 20-player raid', () => {
      const list = crowd({ tank: 2, healer: 7, melee: 5 });
      expect(inside(list, [raid('hyjal-summit', 'a')])[0]).toHaveLength(7);
    });
  });

  it('lets people join a raid at another time on the same night', () => {
    const people = crowd({ tank: 2, healer: 4, melee: 7, ranged: 7 });
    const raids = [
      raid('hyjal-summit', 'r1'),
      raid('onyxias-lair', 'ony', '2027-01-06T04:00:00.000Z'),
    ];
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    expect(ids(result, 'r1')).toHaveLength(20);
    expect(ids(result, 'ony')).toHaveLength(20);
  });
});

describe('tank and healer spots', () => {
  const ten = () => [raid('barrow-deeps', 'k1')];
  const placed = (people: Person[], raids: Raid[], current = EMPTY) => {
    const result = splitNight(raids, () => people, current, NO_RULES);
    return raids.map((r) => raidNotes(r, members(people, ids(result, r.id))));
  };

  it('stay empty when nobody can fill them', () => {
    const [notes] = placed(crowd({ tank: 1, healer: 1, melee: 6, ranged: 6 }), ten());
    expect(notes?.counts.tank).toBe(1);
    expect(notes?.counts.healer).toBe(1);
    expect(notes?.open).toBe(2);
  });

  it('stay empty in the raid that goes without', () => {
    const people = crowd({ tank: 3, healer: 4, melee: 7, ranged: 7 });
    const raids = [raid('barrow-deeps', 'k1'), raid('barrow-deeps', 'k2')];
    const result = placed(people, raids);
    expect(result.map((n) => n.counts.tank).sort()).toEqual([1, 2]);
    expect(result.map((n) => n.open).sort()).toEqual([0, 1]);
  });

  it('are two of each in a 20-player raid too', () => {
    const people = crowd({ healer: 5, melee: 10, ranged: 10 });
    const [notes] = placed(people, [raid('hyjal-summit', 'r1')]);
    expect(notes?.open).toBe(2);
  });

  it('do not unseat people an officer pinned', () => {
    const people = crowd({ melee: 5, ranged: 5 });
    const current: Rosters = {
      slots: { k1: people.map((p) => ({ id: p.id, pinned: true })) },
      benched: [],
    };
    expect(placed(people, ten(), current)[0]?.open).toBe(0);
  });
});

describe('who gets a spot first', () => {
  it('is coming, then tentative, then late', () => {
    const people = crowd({ tank: 2, healer: 2, melee: 8 });
    const melee = people.filter((p) => p.role === 'melee');
    // 5 coming, 1 tentative and 2 late for 6 damage spots. The late ones signed up first.
    for (const [i, p] of melee.entries())
      p.status = i < 2 ? 'late' : i === 7 ? 'tentative' : 'going';
    const result = splitNight([raid('barrow-deeps', 'k1')], () => people, EMPTY, NO_RULES);
    const out = melee.filter((p) => !ids(result, 'k1').includes(p.id)).map((p) => p.id);
    expect(out).toEqual(['melee-0', 'melee-1']);
  });
});

describe('tanks and healers of one class', () => {
  const ten = (id: string) => raid('barrow-deeps', id);
  /** Healers of these classes, in the order they signed up, with two tanks and six damage. */
  const withHealers = (...classes: Person['className'][]) => {
    const people = crowd({ healer: classes.length, tank: 2, melee: 6 });
    for (const [i, p] of people.filter((x) => x.role === 'healer').entries()) {
      p.className = classes[i] ?? null;
    }
    return people;
  };
  const healers = (people: Person[], raids: Raid[]) => {
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    return raids.map((r) =>
      members(people, ids(result, r.id))
        .filter((p) => p.role === 'healer')
        .map((p) => p.className)
        .sort(),
    );
  };

  it('are parted by passing over an earlier signup', () => {
    const people = withHealers('Druid', 'Druid', 'Priest');
    expect(healers(people, [ten('k1')])).toEqual([['Druid', 'Priest']]);
  });

  it('are paired when the other class is less sure to come', () => {
    const people = withHealers('Druid', 'Druid', 'Priest');
    (people[2] as Person).status = 'tentative';
    expect(healers(people, [ten('k1')])).toEqual([['Druid', 'Druid']]);
  });

  it('are shared between two raids', () => {
    const people = [
      ...withHealers('Druid', 'Druid', 'Priest', 'Priest'),
      ...crowd({ tank: 4, ranged: 6 }).slice(2),
    ];
    expect(healers(people, [ten('k1'), ten('k2')])).toEqual([
      ['Druid', 'Priest'],
      ['Druid', 'Priest'],
    ]);
  });
});

describe('covering buffs when there are more people than spots', () => {
  const ten = [raid('barrow-deeps', 'r1')];
  /** Ten people with no warrior among them, and a warrior who signed up last. */
  const waiting = (status: Person['status']) => {
    const people = crowd({ tank: 2, healer: 2, ranged: 7 });
    for (const p of people) if (p.className === 'Warrior') p.className = 'Paladin';
    const last = people.at(-1) as Person;
    Object.assign(last, { className: 'Warrior', spec: 'Fury', role: 'melee', status });
    return { people, last };
  };

  it('takes a missing buff over an earlier signup', () => {
    const { people, last } = waiting('going');
    const result = splitNight(ten, () => people, EMPTY, NO_RULES);
    expect(ids(result, 'r1')).toHaveLength(10);
    expect(ids(result, 'r1')).toContain(last.id);
  });

  it('never takes a buff over someone surer to come, or a main', () => {
    const tentative = waiting('tentative');
    expect(
      ids(
        splitNight(ten, () => tentative.people, EMPTY, NO_RULES),
        'r1',
      ),
    ).not.toContain(tentative.last.id);
    const alt = waiting('going');
    alt.last.alt = true;
    expect(
      ids(
        splitNight(ten, () => alt.people, EMPTY, NO_RULES),
        'r1',
      ),
    ).not.toContain(alt.last.id);
  });
});
