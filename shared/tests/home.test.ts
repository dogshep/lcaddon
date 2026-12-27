import { expect, it } from 'vitest';
import { byGame, type Night, type Trophy, upcoming } from '../src/index.ts';

const night = (id: string, startTime: string, status: Night['status'] = 'open'): Night => ({
  id,
  title: id,
  startTime,
  status,
  eventId: null,
  raids: [],
});

it('lists nights soonest first, until they are finished or six hours old', () => {
  const now = new Date('2027-01-06T03:00:00.000Z');
  const nights = [
    night('later', '2027-01-08T01:00:00.000Z', 'locked'),
    night('going on', '2027-01-06T01:00:00.000Z'),
    night('finished early', '2027-01-06T01:00:00.000Z', 'finished'),
    night('just inside', '2027-01-05T21:00:01.000Z'),
    night('too old', '2027-01-05T21:00:00.000Z'),
  ];
  expect(upcoming(nights, now).map((n) => n.id)).toEqual(['just inside', 'going on', 'later']);
});

it('groups trophies by game and keeps the order inside each', () => {
  const trophy = (game: Trophy['game'], title: string): Trophy => ({
    game,
    title,
    result: '1:00',
    detail: null,
    month: null,
    url: null,
  });
  const groups = byGame([
    trophy('classic', 'a'),
    trophy('sod', 'b'),
    trophy('classic', 'c'),
    trophy('forever', 'd'),
  ]);
  expect(groups.map((g) => [g.id, g.trophies.map((t) => t.title)])).toEqual([
    ['forever', ['d']],
    ['sod', ['b']],
    ['classic', ['a', 'c']],
  ]);
});
