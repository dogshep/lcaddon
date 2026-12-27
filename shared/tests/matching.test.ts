import { describe, expect, it } from 'vitest';
import { matchPeople, type Reserve, type Signup } from '../src/index.ts';

const signup = (id: string, over: Partial<Signup> = {}): Signup => ({
  id,
  name: `Nick ${id}`,
  className: 'Mage',
  spec: 'Fire',
  role: 'ranged',
  status: 'going',
  order: 0,
  ...over,
});
const row = (character: string, playerId: string | null, className = 'Mage'): Reserve => ({
  character,
  playerId,
  className,
  spec: '',
  itemId: 1,
  item: 'Test Staff',
  boss: 'Test Boss',
});

it('matches by Discord user even when names differ', () => {
  const { people, unmatched } = matchPeople([signup('p1')], [row('Bob Thetank', 'p1')], {});
  expect(people[0]?.character).toBe('Bob Thetank');
  expect(unmatched).toEqual([]);
});

it('picks the character with the class they signed up with', () => {
  const { people, unmatched } = matchPeople(
    [signup('p1')],
    [row('Alt', 'p1', 'Druid'), row('Main', 'p1')],
    {},
  );
  expect(people[0]?.character).toBe('Main');
  expect(unmatched.map((u) => u.character)).toEqual(['Alt']);
});

it('remembers an officer match for someone without a Discord user', () => {
  const reserves = [row('Sky  Example', null)];
  expect(matchPeople([signup('p2')], reserves, {}).unmatched).toHaveLength(1);
  const { people } = matchPeople([signup('p2')], reserves, { p2: 'sky example' });
  expect(people[0]?.reserves).toHaveLength(1);
});

describe('a saved match to a character another Discord user reserved', () => {
  const reserves = [row('Bree Example', 'p1'), row('Cato Example', 'p2')];

  it('gives way when both people are on the sheet', () => {
    const { people, unmatched } = matchPeople([signup('p1'), signup('p2')], reserves, {
      p1: 'cato example',
    });
    expect(people.map((p) => p.character)).toEqual(['Bree Example', 'Cato Example']);
    expect(unmatched).toEqual([]);
  });

  it('gives way when the other person did not sign up', () => {
    const { people, unmatched } = matchPeople([signup('p1')], reserves, { p1: 'cato example' });
    expect(people[0]?.character).toBe('Bree Example');
    expect(unmatched.map((u) => u.character)).toEqual(['Cato Example']);
  });

  it('still works when someone reserved for a friend', () => {
    const both = [row('Bree Example', 'p1'), row('Friend Example', 'p1')];
    const { people } = matchPeople([signup('p1'), signup('p2')], both, { p2: 'friend example' });
    expect(people.map((p) => p.character)).toEqual(['Bree Example', 'Friend Example']);
  });
});
