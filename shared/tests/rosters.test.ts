import { describe, expect, it } from 'vitest';
import { clearRosters, fitRosters, placePerson, sitOut, togglePin } from '../src/index.ts';
import { ids, raid, twoHyjals } from './people.ts';

const at = (id: string, pinned = false) => ({ id, pinned });
const raids = twoHyjals();
const start = fitRosters(
  { slots: { r1: [at('a'), at('b')], r2: [at('c')] }, benched: ['d'] },
  raids,
);

describe('moving people by hand', () => {
  it('swaps two people between raids and pins both', () => {
    const next = placePerson(start, raids, 'a', 'r2', 0);
    expect(next.slots.r2?.[0]).toEqual(at('a', true));
    expect(next.slots.r1?.[0]).toEqual(at('c', true));
    expect(ids(start, 'r1')).toEqual(['a', 'b']);
  });

  it('does not pin when only the group changes', () => {
    const next = placePerson(start, raids, 'a', 'r1', 7);
    expect(next.slots.r1?.[7]).toEqual(at('a'));
    expect(next.slots.r1?.[0]).toBeNull();
  });

  it('brings someone in from sitting out', () => {
    const next = placePerson(start, raids, 'd', 'r1', 0);
    expect(ids(next, 'r1')).toEqual(['d', 'b']);
    expect(next.benched).toEqual([]);
  });

  it('lets someone join a raid at another time without leaving the first', () => {
    const all = [...raids, raid('onyxias-lair', 'ony', '2027-01-06T04:00:00.000Z')];
    const next = placePerson(start, all, 'a', 'ony', 0);
    expect(ids(next, 'r1')).toContain('a');
    expect(ids(next, 'ony')).toEqual(['a']);
    expect(sitOut(next, 'a', 'ony').benched).toEqual(['d']);
  });

  it('sits people out and pins them', () => {
    const out = sitOut(start, 'a', 'r1');
    expect(ids(out, 'r1')).toEqual(['b']);
    expect(out.benched).toEqual(['d', 'a']);
    expect(togglePin(out, 'a', null).benched).toEqual(['d']);
    expect(togglePin(start, 'b', 'r1').slots.r1?.[1]).toEqual(at('b', true));
  });
});

it('clears every spot, pin and person sitting out', () => {
  expect(clearRosters(raids)).toEqual({
    slots: { r1: Array(20).fill(null), r2: Array(20).fill(null) },
    benched: [],
  });
});
