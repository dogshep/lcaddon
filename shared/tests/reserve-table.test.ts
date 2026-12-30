import { expect, it } from 'vitest';
import {
  findReserves,
  howManyReserved,
  type MatchResult,
  type Person,
  type Raid,
  type Reserve,
  type ReserveRow,
  reserveRows,
  type Slots,
  sortReserves,
} from '../src/index.ts';
import { crowd, raid, reserve } from './people.ts';

const onSheet = (r: Raid, sheetId: string): Raid => ({ ...r, sheetId });
const RAIDS = ['Raid 1', 'Raid 2'].map((id) => onSheet(raid('hyjal-summit', id), 'week'));
const spots = (...ids: string[]): Slots => ids.map((id) => ({ id, pinned: false }));

/** Made-up people A, B and so on, each with the reserves given. */
function wanting(reserves: Record<string, Reserve[]>): Person[] {
  const people = crowd({ melee: Object.keys(reserves).length });
  return Object.entries(reserves).map(([id, list], i) => ({
    ...(people[i] as Person),
    id,
    name: id,
    reserves: list,
  }));
}

function table(night: {
  people: Person[];
  slots?: Record<string, Slots>;
  unmatched?: MatchResult['unmatched'];
  away?: string[];
  notComing?: string[];
}) {
  const { people, slots = {}, unmatched = [], away = [], notComing = [] } = night;
  return reserveRows({
    raids: RAIDS,
    slots,
    sheets: [{ id: 'week', result: { people, unmatched } }],
    away: new Set([...away, ...notComing]),
    coming: new Set(people.map((p) => p.id).filter((id) => !notComing.includes(id))),
  });
}

const names = (row: ReserveRow | undefined) => ({
  total: row?.total,
  ...Object.fromEntries(
    Object.entries(row?.raids ?? {}).map(([id, list]) => [id, list.map((p) => p.name)]),
  ),
  outside: row?.outside.map((p) => p.name),
});

it('lists who reserved an item in each raid', () => {
  const people = wanting({ A: [reserve(1)], B: [reserve(1), reserve(2)], C: [reserve(1)] });
  const rows = table({ people, slots: { 'Raid 1': spots('A'), 'Raid 2': spots('B') } });
  expect(names(rows.find((r) => r.itemId === 1))).toEqual({
    total: 3,
    'Raid 1': ['A'],
    'Raid 2': ['B'],
    outside: ['C'],
  });
  expect(names(rows.find((r) => r.itemId === 2))).toEqual({
    total: 1,
    'Raid 2': ['B'],
    outside: [],
  });
});

it('lists everyone together before the raids are split', () => {
  const [row] = table({ people: wanting({ A: [reserve(1)], B: [reserve(1)] }) });
  expect(names(row)).toEqual({ total: 2, outside: ['A', 'B'] });
});

it('counts a person once for an item they reserved twice', () => {
  const people = wanting({ A: [reserve(1), reserve(1)] });
  const [row] = table({ people, slots: { 'Raid 1': spots('A') } });
  expect(names(row)).toEqual({ total: 1, 'Raid 1': ['A'], outside: [] });
});

it('counts a person in both raids of a night once in the total', () => {
  const people = wanting({ A: [reserve(1)] });
  const [row] = table({ people, slots: { 'Raid 1': spots('A'), 'Raid 2': spots('A') } });
  expect(names(row)).toEqual({ total: 1, 'Raid 1': ['A'], 'Raid 2': ['A'], outside: [] });
});

it('leaves out people who are not coming, even in a spot', () => {
  const people = wanting({ A: [reserve(1)], B: [reserve(1)] });
  const [row] = table({ people, slots: { 'Raid 1': spots('A', 'B') }, notComing: ['B'] });
  expect(names(row)).toEqual({ total: 1, 'Raid 1': ['A'], outside: [] });
});

it('counts someone on the Raid-Helper bench outside the raids', () => {
  const people = wanting({ A: [reserve(1)] });
  const [row] = table({ people, slots: { 'Raid 1': spots('A') }, away: ['A'] });
  expect(names(row)).toEqual({ total: 1, outside: ['A'] });
});

it('includes characters who reserved but did not sign up', () => {
  const [row] = table({
    people: [],
    unmatched: [{ character: 'Zed', className: 'Mage', reserves: [reserve(1)] }],
  });
  expect(names(row)).toEqual({ total: 1, outside: ['Zed'] });
});

it('counts an item only in the raids that use its sheet', () => {
  const [A] = wanting({ A: [reserve(1)] });
  const [sameOnOther] = wanting({ A: [reserve(2)] });
  const result = (person: Person | undefined) => ({
    people: person ? [person] : [],
    unmatched: [],
  });
  const rows = reserveRows({
    raids: [
      onSheet(raid('hyjal-summit', 'Hyjal'), 'week'),
      onSheet(raid('onyxias-lair', 'Onyxia'), 'own'),
    ],
    slots: { Hyjal: spots('A'), Onyxia: spots('A') },
    sheets: [
      { id: 'week', result: result(A) },
      { id: 'own', result: result(sameOnOther) },
    ],
    away: new Set(),
    coming: new Set(['A']),
  });
  expect(rows.map(names)).toEqual([
    { total: 1, Hyjal: ['A'], outside: [] },
    { total: 1, Onyxia: ['A'], outside: [] },
  ]);
});

it('sorts and searches', () => {
  const people = wanting({
    A: [reserve(1, 'Moon Bands'), reserve(2, 'Axe')],
    B: [reserve(1, 'Moon Bands'), reserve(3, 'Moon Axe')],
    C: [reserve(3, 'Moon Axe'), reserve(4, 'Cloak')],
  });
  const rows = table({ people, slots: { 'Raid 1': spots('A'), 'Raid 2': spots('B', 'C') } });
  const items = (by: string, down: boolean) => sortReserves(rows, { by, down }).map((r) => r.item);
  expect(items('total', true)).toEqual(['Moon Axe', 'Moon Bands', 'Axe', 'Cloak']);
  expect(items('total', false)).toEqual(['Axe', 'Cloak', 'Moon Axe', 'Moon Bands']);
  expect(items('item', false)).toEqual(['Axe', 'Cloak', 'Moon Axe', 'Moon Bands']);
  expect(items('item', true)).toEqual(['Moon Bands', 'Moon Axe', 'Cloak', 'Axe']);
  expect(items('Raid 2', true)).toEqual(['Moon Axe', 'Cloak', 'Moon Bands', 'Axe']);
  expect(findReserves(rows, ' moon ').map((r) => r.item)).toEqual(['Moon Bands', 'Moon Axe']);
  expect(findReserves(rows, '')).toHaveLength(4);
});

it('counts people as softres.it does, not items', () => {
  const by = (character: string, itemId: number) => ({ ...reserve(itemId), character });
  const week = { reserves: [by('Aldo', 1), by('Aldo', 2), by('Bryn', 1)] };
  expect(howManyReserved([])).toBe(0);
  expect(howManyReserved([week])).toBe(2);
  // The same person on a second sheet is still one person.
  expect(howManyReserved([week, { reserves: [by('Aldo', 3), by('Cato', 3)] }])).toBe(3);
});
