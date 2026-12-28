import { expect, it } from 'vitest';
import {
  comparePeople,
  type NightView,
  pastRosters,
  rosterPost,
  type Signup,
  withoutReservesIn,
} from '../src/index.ts';
import { crowd, EMPTY, START } from './people.ts';

const person = (name: string, more: Partial<Signup> = {}): Signup => ({
  id: name.toLowerCase(),
  name,
  className: 'Mage',
  spec: 'Fire',
  role: 'ranged',
  status: 'going',
  order: 0,
  ...more,
});
const names = (people: Signup[]) => people.map((p) => p.name);

it('names who is missing and who is new, once each', () => {
  const { missing, added } = comparePeople(
    [person('Aldo'), person('Bree'), person('Cato'), person('Bree')],
    [person('Aldo'), person('Cato', { status: 'absent' }), person('Dune', { status: 'bench' })],
  );
  expect(names(missing)).toEqual(['Bree', 'Cato']);
  expect(names(added)).toEqual(['Dune']);
});

it('sees a player who brings another character as the same person', () => {
  const alt = person('Aldolf', { altOf: 'aldo' });
  expect(comparePeople([alt], [person('Aldo')])).toEqual({ missing: [], added: [] });
  expect(comparePeople([person('Aldo')], [person('Aldo'), alt]).added).toEqual([]);
});

it('leaves reserves and pug needs out of past rosters', () => {
  const signups = crowd({ tank: 1, healer: 2 });
  const raid = {
    id: 'a',
    typeId: 'hyjal-summit',
    name: 'Raid 1',
    size: 20,
    startTime: START,
    sheetId: 'Ab12Cd34',
    targets: { tanks: { min: 2, max: 3 }, healers: { min: 4, max: 5 }, buffs: [] },
  };
  const view = {
    night: { id: 'n', title: 'N', startTime: START, eventId: null, status: 'open', raids: [raid] },
    signups,
    gone: [],
    sheets: [{ id: 'Ab12Cd34', reserves: [], refreshedAt: START, source: 'auto', error: null }],
    matches: {},
    rosters: { ...EMPTY, slots: { a: signups.map((p) => ({ id: p.id, pinned: false })) } },
  } satisfies Partial<NightView>;
  const now = rosterPost(view as unknown as NightView).raids[0];
  const past = pastRosters(view as unknown as NightView).raids[0];
  expect(now?.pugs).toBeTruthy();
  expect(now && withoutReservesIn(now)).toHaveLength(3);
  expect(past?.pugs).toBeNull();
  expect(past && withoutReservesIn(past)).toEqual([]);
  expect(past?.groups.map((g) => g.people.length)).toEqual([3, 0, 0, 0]);
});
