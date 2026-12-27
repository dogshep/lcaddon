import { describe, expect, it } from 'vitest';
import {
  type Person,
  type SaveEntry,
  saveFor,
  sharesSheet,
  splitNight,
  weekOf,
} from '../src/index.ts';
import { crowd, EMPTY, ids, NO_RULES, raid, twoHyjals } from './people.ts';

describe('the raid week', () => {
  it.each([
    ['2026-12-29T14:59:00Z', '2026-12-22'], // Tuesday 6:59 AM Pacific, in winter
    ['2026-12-29T15:00:00Z', '2026-12-29'],
    ['2026-12-30T01:00:00Z', '2026-12-29'], // Tuesday 8 PM Eastern
    ['2027-01-01T01:00:00Z', '2026-12-29'], // Thursday 8 PM Eastern
    ['2027-07-06T13:59:00Z', '2027-06-29'], // Tuesday 6:59 AM Pacific, in summer
    ['2027-07-06T14:00:00Z', '2027-07-06'],
  ])('puts %s in the week of %s', (time, week) => {
    expect(weekOf(time)).toBe(week);
  });
});

describe('sharing a softres.it sheet', () => {
  const TUESDAY = '2026-12-30T01:00:00Z'; // 8 PM Eastern on Tuesday, Dec 29
  it.each([
    ['Thursday that week', '2027-01-01T01:00:00Z', true],
    ['Friday that week', '2027-01-01T16:53:00Z', false],
    ['Tuesday a week later', '2027-01-06T01:00:00Z', false],
  ])('%s: %s', (_, time, shares) => {
    expect(sharesSheet(TUESDAY, time)).toBe(shares);
    expect(sharesSheet(time, TUESDAY)).toBe(shares);
  });
});

const raids = twoHyjals();
const split = (people: Person[], saves: SaveEntry[], current = EMPTY) =>
  splitNight(raids, () => people, current, NO_RULES, saves);
const saved = (person: Person, r: 0 | 1) =>
  saveFor(person, raids[r] ?? raid('hyjal-summit', 'x'), 'tue');

describe('Thursday follows Tuesday', () => {
  const people = crowd({ tank: 4, healer: 8, melee: 8, ranged: 8 });

  it('keeps everyone in their raid', () => {
    const tuesday = split(people, []);
    const saves = people.map((p) => saved(p, ids(tuesday, 'r1').includes(p.id) ? 0 : 1));
    const joined = [...people, ...crowd({ melee: 2 }).map((p) => ({ ...p, id: `new-${p.id}` }))];
    const thursday = split(joined, saves);
    for (const r of ['r1', 'r2']) {
      expect(ids(thursday, r)).toEqual(expect.arrayContaining(ids(tuesday, r)));
      expect(ids(thursday, r)).toHaveLength(15);
    }
  });

  it('opens the second raid when someone is saved to it, however few sign up', () => {
    const few = crowd({ tank: 2, healer: 2, ranged: 4 });
    const last = few.at(-1) as Person;
    expect(ids(split(few, [saved(last, 1)]), 'r2')).toContain(last.id);
  });

  it('never moves a saved person, even when their raid is full or gone', () => {
    const crowded = crowd({ tank: 3, healer: 5, melee: 8, ranged: 8 });
    const rosters = split(
      crowded,
      crowded.map((p) => saved(p, 0)),
    );
    expect(ids(rosters, 'r1')).toHaveLength(20);
    expect(ids(rosters, 'r2')).toEqual([]);
    const other = { ...saved(crowded[0] as Person, 0), raid: 'Another raid' };
    const without = split(crowded, [other]);
    expect([...ids(without, 'r1'), ...ids(without, 'r2')]).not.toContain(crowded[0]?.id);
  });

  it('lets a save beat a pin, and ignores saves on another class or raid type', () => {
    const [one, two, three] = people as [Person, Person, Person];
    const pinned = { slots: { r2: [{ id: one.id, pinned: true }] }, benched: [] };
    const rosters = split(
      people,
      [
        saved(one, 0),
        { ...saved(two, 0), className: 'Mage', raid: 'Elsewhere' },
        { ...saved(three, 0), typeId: 'onyxias-lair', raid: 'Elsewhere' },
      ],
      pinned,
    );
    expect(ids(rosters, 'r1')).toContain(one.id);
    expect([...ids(rosters, 'r1'), ...ids(rosters, 'r2')]).toHaveLength(28);
  });

  it('does not hold a spot for someone who might not come', () => {
    const full = crowd({ tank: 6, healer: 10, melee: 12, ranged: 12 });
    const maybe: Person = { ...(full[0] as Person), id: 'maybe', status: 'tentative' };
    const rosters = split([...full, maybe], [saved(maybe, 0)]);
    expect([...ids(rosters, 'r1'), ...ids(rosters, 'r2')]).not.toContain('maybe');
  });
});

describe('10 and 40-player raids', () => {
  const tens = (starts: string[]) => starts.map((s, i) => raid('barrow-deeps', `g${i + 1}`, s));
  const NIGHT = '2027-01-09T01:00:00.000Z';
  const LATER = '2027-01-09T04:00:00.000Z';

  it('fills three 10-player raids and leaves the fourth alone', () => {
    const people = crowd({ tank: 6, healer: 6, melee: 9, ranged: 9 });
    const rosters = splitNight(tens([NIGHT, NIGHT, NIGHT, NIGHT]), () => people, EMPTY, NO_RULES);
    expect(['g1', 'g2', 'g3', 'g4'].map((g) => ids(rosters, g).length)).toEqual([10, 10, 10, 0]);
  });

  it('puts everyone in one 40-player raid', () => {
    const people = crowd({ tank: 4, healer: 9, melee: 14, ranged: 13 });
    const rosters = splitNight([raid('onyxias-lair', 'ony')], () => people, EMPTY, NO_RULES);
    expect(ids(rosters, 'ony')).toHaveLength(40);
  });

  it('gives mains spots before alts', () => {
    const people = crowd({ tank: 2, healer: 2, melee: 4, ranged: 4 }).map((p, i) =>
      i === 4 || i === 5 ? { ...p, order: -1, alt: true } : p,
    );
    const rosters = splitNight(tens([NIGHT]), () => people, EMPTY, NO_RULES);
    expect(ids(rosters, 'g1')).toHaveLength(10);
    expect(ids(rosters, 'g1')).not.toContain(people[4]?.id);
  });

  it('never needs one player in two places, or one character in two saves', () => {
    const mains = crowd({ tank: 2, healer: 2, melee: 3, ranged: 3 });
    const alts = mains.map((p) => ({ ...p, id: `alt-${p.id}`, alt: true, altOf: p.id }));
    const everyone = [...mains, ...alts];
    const together = splitNight(tens([NIGHT, NIGHT]), () => everyone, EMPTY, NO_RULES);
    expect(ids(together, 'g1').sort()).toEqual(mains.map((p) => p.id).sort());
    expect(ids(together, 'g2')).toEqual([]);
    const apart = splitNight(tens([NIGHT, LATER]), () => everyone, EMPTY, NO_RULES);
    expect(ids(apart, 'g1').sort()).toEqual(mains.map((p) => p.id).sort());
    expect(ids(apart, 'g2').sort()).toEqual(alts.map((p) => p.id).sort());
  });
});
