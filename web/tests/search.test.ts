import type { NightView, Person, Raid, ReserveRow, Rosters } from '@raid/shared';
import { expect, test } from 'vitest';
import { search, whereIs } from '../src/search.ts';

const helm = { itemId: 1, item: 'Helm of the Test Tier' };
const sword = { itemId: 2, item: 'Practice Sword' };
const person = (
  id: string,
  name: string,
  reserves: object[] = [],
  character = null as string | null,
) => ({ id, name, character, reserves, status: 'coming' }) as unknown as Person;
const aldo = person('a', 'Aldo', [helm]);
const aldina = person('b', 'Aldina', [sword]);
const bree = person('c', 'Bree', [helm], 'Breezy');
const rows = [
  { ...helm, raids: { r1: [aldo, bree] }, outside: [{ id: 'x', name: 'Finnabar' }] },
  { ...sword, raids: {}, outside: [aldina] },
] as unknown as ReserveRow[];
const night = { signups: [aldina, aldo, bree], rows, placed: new Set(['a', 'c']) };
const names = (people: Person[] = []) => people.map((p) => p.name);

test('nothing typed leaves everything', () => {
  expect(search('  ', night)).toBeNull();
});

test('a name finds people, those with a spot first, and what they reserved', () => {
  const found = search('ald', night);
  expect(names(found?.people)).toEqual(['Aldo', 'Aldina']);
  expect(found?.rows).toHaveLength(2);
  expect(names(search('breez', night)?.signups)).toEqual(['Bree']);
});

test('an item finds everyone who reserved it, but nobody by name', () => {
  const found = search('test tier', night);
  expect(found?.people).toEqual([]);
  expect(found?.rows.map((r) => r.item)).toEqual([helm.item]);
  expect(names(found?.signups)).toEqual(['Aldo', 'Bree']);
  expect(found?.fits('Finnabar', [1])).toBe(true);
});

test('someone who reserved without signing up is found by name', () => {
  const found = search('finna', night);
  expect(found?.rows.map((r) => r.item)).toEqual([helm.item]);
  expect(found?.fits('Finnabar', [])).toBe(true);
});

test('something that fits nothing finds nothing', () => {
  const found = search('zzz', night);
  expect([found?.people, found?.rows, found?.signups]).toEqual([[], [], []]);
});

test('a person is in a raid, left out, not coming or not split yet', () => {
  const raids = [{ id: 'r1', name: 'Raid 1', startTime: '2027-01-06T01:00:00Z' }] as Raid[];
  const tonight = { raids } as NightView['night'];
  const spots = Array.from({ length: 10 }, (_, i) => (i === 6 ? { id: 'a' } : null));
  const rosters = { slots: { r1: spots }, benched: [] } as unknown as Rosters;
  const none = { slots: { r1: [] }, benched: [] } as Rosters;
  expect(whereIs(aldo, tonight, rosters)).toBe('Raid 1, group 2, at 8:00 PM Eastern');
  expect(whereIs(bree, tonight, rosters)).toBe('not in a raid');
  expect(whereIs(bree, tonight, none)).toContain('not split yet');
  expect(whereIs({ ...bree, status: 'absent' }, tonight, rosters)).toContain('not coming');
});

test('someone added by hand is still found by the name that was typed', () => {
  const pug = { ...person('p', 'Pugsy'), addedAs: 'Trade pug' };
  expect(names(search('trade', { ...night, signups: [pug] })?.people)).toEqual(['Pugsy']);
});
