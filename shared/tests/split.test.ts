import { describe, expect, it } from 'vitest';
import { type Person, pugNeeds, raidNotes, splitNight } from '../src/index.ts';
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
      const notes = raidNotes(r, members(people, ids(result, r.id)), []);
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
    const rules = { importantItems: ['of the sentinel'], pairs: [] };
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
      const notes = raidNotes(r, members(people, ids(result, r.id)), []);
      expect([notes.counts.tank, notes.counts.healer]).toEqual([2, 4]);
      expect(notes.contested[0]?.people).toHaveLength(6);
    }
  });

  it('names what a raid lacks', () => {
    const people = crowd({ tank: 1, healer: 3, melee: 10, ranged: 10 });
    const raids = twoHyjals();
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    const notes = raids.map((r) => raidNotes(r, members(people, ids(result, r.id)), []));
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
      expect(raidNotes(r, members(people, ids(result, r.id)), []).missingBuffs).toEqual([]);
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
      importantItems: [],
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

describe('other raids', () => {
  it('fills three 10-player raids from 28 people and leaves the fourth empty', () => {
    const people = crowd({ tank: 6, healer: 6, melee: 8, ranged: 8 });
    const raids = ['a', 'b', 'c', 'd'].map((id) => raid('barrow-deeps', id));
    const result = splitNight(raids, () => people, EMPTY, NO_RULES);
    expect(raids.map((r) => ids(result, r.id).length)).toEqual([10, 9, 9, 0]);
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
