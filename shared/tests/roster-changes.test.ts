import { expect, it } from 'vitest';
import { rosterChanges } from '../src/roster-changes.ts';
import type { Raid, Rosters } from '../src/types.ts';

const raids = ['Raid 1', 'Raid 2'].map((name) => ({ id: name, name }) as Raid);
const rosters = (one: (string | null)[], two: string[], benched: string[] = []): Rosters => {
  const slot = (id: string | null) =>
    id ? { id: id.replace('!', ''), pinned: id.endsWith('!') } : null;
  return { slots: { 'Raid 1': one.map(slot), 'Raid 2': two.map(slot) }, benched };
};
const say = (before: Rosters, after: Rosters) => rosterChanges(before, after, raids, (id) => id);
const start = rosters(['Aldo', 'Bree', 'Cato'], ['Dune']);

it('says who moved, joined, left and sat out', () => {
  expect(say(start, rosters(['Eli'], ['Dune', 'Aldo', 'Bree'], ['Cato', 'Finn']))).toBe(
    'moved Aldo, Bree from Raid 1 to Raid 2; took Cato out of Raid 1; put Eli in Raid 1; ' +
      'marked Finn as sitting out',
  );
});

it('says when only groups or pins changed', () => {
  expect(say(start, rosters([null, 'Bree', 'Cato', null, null, 'Aldo'], ['Dune']))).toBe(
    'changed the groups in Raid 1',
  );
  expect(say(start, rosters(['Aldo!', 'Bree', 'Cato'], ['Dune']))).toBe('changed who is pinned');
  expect(say(start, start)).toBeNull();
});

it('names 20 people and counts the rest', () => {
  const many = Array.from({ length: 25 }, (_, i) => `p${i + 1}`);
  const text = say(rosters(['Aldo', ...many], []), rosters(['Aldo'], many));
  expect(text).toContain('p20 from Raid 1 to Raid 2; changed 5 more');
  expect(text).not.toContain('p21');
});
