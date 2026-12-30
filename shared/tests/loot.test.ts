import { describe, expect, it } from 'vitest';
import {
  type Award,
  checkLoot,
  findRaid,
  type LootContext,
  type LootNight,
  type Raid,
  type ReadAward,
  type Reserve,
  rollOf,
  wasReserved,
} from '../src/index.ts';
import { raid, reserve } from './people.ts';

const ONYXIA_ITEM = 18813;
const HYJAL_ITEM = 278504;
const at8 = '2027-01-06T01:00:00.000Z';

const person = (id: string, name = id) => ({
  id,
  name,
  className: null,
  spec: null,
  role: null,
  status: 'going' as const,
  order: 0,
});

/** `people` says who is in which raid. */
function night(raids: Raid[], people: Record<string, string[]>, reserves: Reserve[] = []) {
  const everyone = [...new Set(Object.values(people).flat())];
  const view: LootContext['view'] = {
    night: {
      id: raids.map((r) => r.id).join(),
      title: 'Test',
      startTime: raids[0]?.startTime ?? at8,
      eventId: null,
      status: 'finished',
      raids: raids.map((r) => ({ ...r, sheetId: `sheet-${r.typeId}` })),
    },
    signups: everyone.map((id) => person(id)),
    gone: [],
    rosters: {
      slots: Object.fromEntries(
        Object.entries(people).map(([r, list]) => [
          r,
          [null, ...list.map((id) => ({ id, pinned: false }))],
        ]),
      ),
      benched: [],
    },
    sheets: [...new Set(raids.map((r) => `sheet-${r.typeId}`))].map((id) => ({
      id,
      reserves: id === `sheet-${raids[0]?.typeId}` ? reserves : [],
      refreshedAt: null,
      source: null,
      error: null,
    })),
    matches: {},
    loot: null,
  };
  return view;
}

const won = (character: string, itemId = 1, at = '2027-01-05'): ReadAward => ({
  itemId,
  character,
  at,
  offspec: false,
});

const check = (view: LootContext['view'], awards: ReadAward[], more: Partial<LootContext> = {}) =>
  checkLoot(
    { sheetId: null, awards, ignored: 0, unread: [] },
    { view, others: [], names: {}, past: [], picks: {}, ...more },
  );

const twoHyjals = () => [raid('hyjal-summit', 'r1'), raid('hyjal-summit', 'r2')];
const saved = (awards: Pick<Award, 'itemId' | 'character' | 'personId'>[]) => ({
  version: '1',
  awards: awards as Award[],
});

describe('which awards belong to the night', () => {
  const view = night(twoHyjals(), { r1: ['moro'] });

  it('goes by the Eastern date, and asks about the day after', () => {
    const result = check(view, [
      won('moro', 1, '2027-01-04'),
      won('moro', 2, '2027-01-05'),
      won('moro', 3, '2027-01-06'),
      won('moro', 4, '2027-01-07'),
    ]);
    expect(result.leftOut).toBe(2);
    expect(result.awards).toMatchObject([
      { award: { itemId: 2 }, selected: true, why: null },
      { award: { itemId: 3 }, selected: false, why: 'day-after' },
    ]);
  });

  it('goes by the time when there is one, also past midnight', () => {
    const times = [
      '2027-01-05T22:59:00.000Z',
      '2027-01-05T23:01:00.000Z',
      '2027-01-06T10:59:00.000Z',
      '2027-01-06T11:01:00.000Z',
    ];
    const awards = times.map((at, i) => won('moro', i, at));
    expect(check(view, awards).awards.map((x) => x.award.itemId)).toEqual([1, 2]);
  });

  it('stops when another night starts', () => {
    const late = '2027-01-06T03:00:00.000Z';
    const other = night([raid('onyxias-lair', 'o', late)], { o: ['moro'] });
    const awards = [
      won('moro', 1, '2027-01-06T02:59:00.000Z'),
      won('moro', 2, '2027-01-06T03:01:00.000Z'),
    ];
    expect(check(view, awards, { others: [other] }).awards.map((x) => x.award.itemId)).toEqual([1]);
    expect(check(other, awards, { others: [view] }).awards.map((x) => x.award.itemId)).toEqual([2]);
  });

  it('decides between two nights on one date by roster, then by item', () => {
    const here = night(twoHyjals(), { r1: ['moro', 'sela'] });
    const other = night([raid('onyxias-lair', 'o')], { o: ['moro', 'tarn'] });
    const awards = [
      won('sela', 1),
      won('tarn', 2),
      won('moro', HYJAL_ITEM),
      won('moro', ONYXIA_ITEM),
      won('moro', 3),
    ];
    const result = check(here, awards, { others: [other] });
    expect(result.leftOut).toBe(2);
    expect(result.awards).toMatchObject([
      { award: { itemId: 1 }, selected: true },
      { award: { itemId: HYJAL_ITEM }, selected: true },
      { award: { itemId: 3 }, selected: false, why: 'other-night' },
    ]);
  });
});

describe('loot without a raid night', () => {
  const lootOnly = (typeId = 'onyxias-lair') => {
    const view = night([raid(typeId, 'o')], {});
    view.night.lootOnly = true;
    return view;
  };

  it('takes the whole day, whatever the time', () => {
    const result = check(lootOnly(), [
      won('zed', 1),
      won('zed', 2, '2027-01-05T15:00:00.000Z'),
      won('zed', 3, '2027-01-06T04:30:00.000Z'),
      won('zed', 4, '2027-01-06T06:00:00.000Z'),
      won('zed', 5, '2027-01-04'),
    ]);
    expect(result.leftOut).toBe(1);
    expect(result.awards.map((a) => [a.award.itemId, a.why])).toEqual([
      [1, null],
      [2, null],
      [3, null],
      [4, 'day-after'],
    ]);
  });

  it('is told apart from a raid night that day by the item, also for its raiders', () => {
    const hyjal = night(twoHyjals(), { r1: ['moro'] });
    const awards = [won('moro', ONYXIA_ITEM), won('moro', HYJAL_ITEM), won('moro', 1)];
    const here = check(lootOnly(), awards, { others: [hyjal] });
    expect(here.awards).toMatchObject([
      { award: { itemId: ONYXIA_ITEM }, selected: true },
      { award: { itemId: 1 }, selected: false, why: 'other-night' },
    ]);
    const there = check(hyjal, awards, { others: [lootOnly()] });
    expect(there.awards).toMatchObject([
      { award: { itemId: HYJAL_ITEM }, selected: true },
      { award: { itemId: 1 }, selected: false },
    ]);
  });

  it('sorts an evening of both raids, also right before the raid night', () => {
    const hyjal = night(twoHyjals(), { r1: ['moro'] });
    const early = '2027-01-06T00:40:00.000Z';
    const drops = [17966, 18422, 278550, 278552, 279031, 279032, 279033];
    const awards = drops.flatMap((id) => [won('moro', id, early), won('zed', id, early)]);
    const later = [won('moro', 278434, '2027-01-06T02:00:00.000Z'), won('zed', 279488, at8)];
    const all = [...awards, ...later];
    const here = check(lootOnly(), all, { others: [hyjal] });
    expect(here.awards.filter((a) => a.selected)).toHaveLength(awards.length);
    expect(here.leftOut).toBe(later.length);
    const there = check(hyjal, all, { others: [lootOnly()] });
    expect(there.awards.map((a) => [a.award.itemId, a.selected])).toEqual([
      [278434, true],
      [279488, true],
    ]);
  });

  it('never ends a raid night early', () => {
    const early = night(
      [{ ...raid('hyjal-summit', 'r1'), startTime: '2027-01-06T00:00:00.000Z' }],
      {
        r1: ['moro'],
      },
    );
    const late = won('moro', HYJAL_ITEM, '2027-01-06T02:00:00.000Z');
    expect(check(early, [late], { others: [lootOnly()] }).awards).toHaveLength(1);
  });
});

describe('the raid', () => {
  it('is where the winner was, or where the item drops', () => {
    const raids = [...twoHyjals(), raid('onyxias-lair', 'o')];
    const view = night(raids, { r1: ['moro'], r2: ['sela'], o: ['moro', 'sela'] });
    const at = (id: string | null, item: number) => findRaid(view, id, item)?.id;
    expect(at('moro', HYJAL_ITEM)).toBe('r1');
    expect(at('sela', HYJAL_ITEM)).toBe('r2');
    expect(at('moro', ONYXIA_ITEM)).toBe('o');
    expect(at('moro', 1)).toBeUndefined();
    // A pug, or an item that was disenchanted.
    expect(at(null, ONYXIA_ITEM)).toBe('o');
    expect(at(null, HYJAL_ITEM)).toBeUndefined();
  });

  it("also knows items from the raid's softres.it sheet", () => {
    const raids = [raid('barrow-deeps', 'b'), raid('onyxias-lair', 'o')];
    const view = night(raids, { b: ['moro'], o: ['moro'] }, [reserve(77)]);
    expect(findRaid(view, 'moro', 77)?.id).toBe('b');
    expect(check(view, [won('moro', 77)]).awards[0]?.award.item).toBe('Item 77');
  });
});

describe('who won', () => {
  const id = (view: LootNight, character: string, more: Partial<LootContext> = {}) => {
    const row = check({ ...view, loot: null }, [won(character)], more).awards[0];
    return row?.unknown ? 'unknown' : row?.award.personId;
  };
  const by = (character: string, playerId: string) => ({ ...reserve(5), character, playerId });

  it('comes from the sheet, then earlier matches, then the signup name', () => {
    const view = night(twoHyjals(), { r1: ['moro', 'sela', 'tarn'] }, [by('Moro Ashfall', 'moro')]);
    const past = [
      { character: 'Moro Ashfall', personId: 'tarn' },
      { character: 'Sela', personId: 'tarn' },
      { character: 'Wisp Emberfall', personId: 'sela' },
    ];
    expect(id(view, 'moro  ASHFALL', { past })).toBe('moro');
    expect(id(view, 'Sela Ash', { names: { sela: 'Sela Ash' } })).toBe('sela');
    expect(id(view, 'Wisp Emberfall', { past })).toBe('sela');
    expect(id(view, 'Sela', { past })).toBe('tarn');
    expect(id(view, 'Sela')).toBe('sela');
    expect(id(view, 'Pugsy Stranger')).toBe('unknown');
  });

  it('is left to the officer when two people fit, and follows what they pick', () => {
    const view = night(twoHyjals(), { r1: ['moro'], r2: ['sela'] });
    const names = { moro: 'Same Name', sela: 'Same Name' };
    expect(id(view, 'Same Name', { names })).toBe('unknown');
    const picks = { 'same name': 'sela' };
    expect(id(view, 'Same Name', { names, picks })).toBe('sela');
    expect(check(view, [won('Same Name')], { picks }).awards[0]?.award.raidId).toBe('r2');
    expect(id(view, 'Pugsy', { picks: { pugsy: null } })).toBeNull();
  });

  it('is nobody for a disenchanted item', () => {
    expect(id(night(twoHyjals(), { r1: ['moro'] }), '')).toBeNull();
  });
});

describe('pasting more than once', () => {
  const view = night(twoHyjals(), { r1: ['moro'], r2: ['sela'] });

  it('adds nothing twice, and keeps real doubles', () => {
    const awards = [won('moro', 1), won('moro', 1), won('Pugsy', 2), won('', 2)];
    expect(check(view, awards).awards).toHaveLength(4);
    const once = [
      { itemId: 1, character: 'moro', personId: 'moro' },
      { itemId: 2, character: 'PUGSY', personId: null },
      { itemId: 2, character: '', personId: null },
    ];
    const again = check({ ...view, loot: saved(once) }, awards);
    expect(again.saved).toBe(3);
    expect(again.awards).toMatchObject([{ award: { itemId: 1 } }]);
  });

  it("adds only what is new from a second officer's export", () => {
    const first = saved([{ itemId: 1, character: 'moro', personId: 'moro' }]);
    const second = check({ ...view, loot: first }, [won('moro', 1), won('sela', 1)]);
    expect(second.awards).toMatchObject([{ award: { personId: 'sela' } }]);
  });

  it('counts the night itself before the day after', () => {
    const loot = saved([{ itemId: 1, character: 'moro', personId: 'moro' }]);
    const awards = [won('moro', 1, '2027-01-06'), won('moro', 1)];
    expect(check({ ...view, loot }, awards).awards).toMatchObject([{ why: 'day-after' }]);
  });
});

describe('rolls for loot that is already saved', () => {
  const view = night(twoHyjals(), { r1: ['moro'] });
  const old = { id: 'a', itemId: 1, character: 'moro', personId: 'moro', offspec: false };
  const again = (was: object, now: Partial<ReadAward>) => {
    const loot = { version: '1', awards: [{ ...old, ...was } as Award] };
    return check({ ...view, loot }, [{ ...won('moro', 1), ...now }]);
  };

  it('are added once, and never against what an officer said', () => {
    const result = again({}, { roll: 'MS' });
    expect(result).toMatchObject({ awards: [], saved: 1 });
    expect(result.rolls).toEqual([{ id: 'a', roll: 'MS', offspec: false }]);
    expect(again({ roll: 'MS' }, { roll: 'MS' }).rolls).toEqual([]);
    expect(again({ offspec: true }, { roll: 'MS' }).rolls).toEqual([]);
    expect(again({}, {}).rolls).toEqual([]);
  });

  it('are only MS if something says so', () => {
    expect(rollOf({ offspec: false })).toBeNull();
    expect(rollOf({ offspec: true })).toBe('OS');
    expect(rollOf({ offspec: false, roll: 'MS' })).toBe('MS');
  });
});

it('knows whether the winner reserved the item', () => {
  const view = night(twoHyjals(), { r1: ['moro'] }, [
    { ...reserve(5), character: 'Moro Ashfall', playerId: 'moro' },
    { ...reserve(6), character: 'Pugsy' },
  ]);
  const award = { ...won('Moro Alt', 5), item: '', raidId: 'r1', source: 'hand', sourceId: null };
  const by = (personId: string | null, more = {}) =>
    wasReserved(view, { ...award, source: 'hand', personId, ...more });
  expect(by('moro')).toBe(true);
  expect(by('moro', { itemId: 6 })).toBe(false);
  expect(by(null, { itemId: 6, character: 'pugsy', raidId: null })).toBe(true);
  expect(by(null, { itemId: 6, character: '' })).toBe(false);
});
