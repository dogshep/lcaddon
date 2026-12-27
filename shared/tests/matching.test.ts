import { expect, it } from 'vitest';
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
