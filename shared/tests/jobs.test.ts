import { describe, expect, it } from 'vitest';
import {
  type ClassName,
  fillJobs,
  type Job,
  jobPlaces,
  jobRows,
  jobsOf,
  jobsText,
  listChanged,
  type RaidJobs,
  type Role,
  switchToList,
} from '../src/index.ts';
import { crowd } from './people.ts';

const job = (id: string, need: string | null, more: Partial<Job> = {}): Job => ({
  id,
  boss: 'Test Boss',
  name: `Job ${id}`,
  need,
  prefer: null,
  count: 1,
  inOrder: false,
  mark: null,
  tip: '',
  ...more,
});
const who = (id: string, className: ClassName | null, role: Role = 'melee') => ({
  id,
  className,
  role,
});
const empty = (...jobs: Job[]): RaidJobs => ({ jobs, people: {} });
const NOBODY = new Set<string>();
const fill = (raid: RaidJobs, members: ReturnType<typeof who>[], before = {}, away = NOBODY) =>
  fillJobs(raid, members, away, before).people;

describe('filling jobs', () => {
  it('keeps the only person who can do a job free for it', () => {
    // The mage could do both, and comes first for the curse.
    const jobs = empty(job('curse', 'curse'), job('kick', 'interrupt', { count: 2 }));
    const raid = [who('mage', 'Mage'), who('rogue', 'Rogue'), who('druid', 'Druid')];
    const people = fill(jobs, raid);
    expect(people.curse).toEqual(['druid']);
    expect(people.kick?.sort()).toEqual(['mage', 'rogue']);
  });

  it('gives a second job only when it has to', () => {
    const jobs = empty(job('sheep', 'sheep'), job('curse', 'curse'));
    expect(fill(jobs, [who('mage', 'Mage')])).toEqual({ sheep: ['mage'], curse: ['mage'] });
    expect(fill(jobs, [who('mage', 'Mage'), who('druid', 'Druid')]).curse).toEqual(['druid']);
  });

  it('never gives a tank something else on the same boss', () => {
    const jobs = empty(job('kick', 'interrupt'), job('tank', 'tank'));
    expect(fill(jobs, [who('a', 'Warrior', 'tank')])).toEqual({ kick: [null], tank: ['a'] });
    // With a rogue there, a spare tank is the second choice.
    const three = [who('a', 'Warrior', 'tank'), who('b', 'Warrior', 'tank'), who('c', 'Rogue')];
    expect(fill(jobs, three).kick).toEqual(['c']);
  });

  it('has healers dispel, but not interrupt if someone else can', () => {
    const jobs = empty(job('kick', 'interrupt'), job('poison', 'poison'));
    const members = [
      who('healer', 'Shaman', 'healer'),
      who('enh', 'Shaman'),
      who('ret', 'Paladin'),
    ];
    expect(fill(jobs, members)).toEqual({ kick: ['enh'], poison: ['healer'] });
  });

  it('leaves a job open when nobody can do it, and never puts someone in it twice', () => {
    const jobs = empty(job('sheep', 'sheep', { count: 2 }));
    expect(fill(jobs, [who('mage', 'Mage'), who('x', null)]).sheep).toEqual(['mage', null]);
  });

  it('skips people who cancelled', () => {
    const members = [who('a', 'Mage'), who('b', 'Mage')];
    expect(fill(empty(job('sheep', 'sheep')), members, {}, new Set(['a'])).sheep).toEqual(['b']);
  });

  it('changes only open places and those of people who left the raid', () => {
    const jobs = {
      ...empty(job('one', 'interrupt', { count: 3 })),
      people: { one: ['c', 'left', null] },
    };
    const members = [who('a', 'Rogue'), who('b', 'Rogue'), who('c', 'Priest')];
    const people = fill(jobs, members).one;
    expect(people?.[0]).toBe('c');
    expect(people?.slice(1).sort()).toEqual(['a', 'b']);
  });

  it('prefers last time, then the class to try first, then fewer jobs', () => {
    const members = [who('a', 'Mage'), who('b', 'Rogue'), who('c', 'Rogue')];
    const kick = empty(job('kick', 'interrupt', { prefer: 'Rogue' }));
    expect(fill(kick, members).kick).toEqual(['b']);
    expect(fill(kick, members, { kick: ['a'] }).kick).toEqual(['a']);
    const twice = empty(job('one', 'sap'), job('two', 'sap', { boss: 'Other Boss' }));
    expect(fill(twice, members)).toEqual({ one: ['b'], two: ['c'] });
  });

  it('keeps the same turns as last time', () => {
    const members = [who('a', 'Rogue'), who('b', 'Rogue')];
    const kick = empty(job('kick', 'interrupt', { count: 2, inOrder: true }));
    expect(fill(kick, members, { kick: ['b', 'a'] }).kick).toEqual(['b', 'a']);
  });

  it('fills a full raid, the same way every time', () => {
    const members = crowd({ tank: 4, healer: 8, melee: 14, ranged: 14 });
    const jobs = Array.from({ length: 10 }, (_, b) => [
      job(`t${b}`, 'tank', { boss: `Boss ${b}`, count: 2 }),
      job(`h${b}`, 'heal', { boss: `Boss ${b}`, count: 4 }),
      job(`k${b}`, 'interrupt', { boss: `Boss ${b}`, count: 3, inOrder: true }),
      job(`c${b}`, 'curse', { boss: `Boss ${b}`, count: 2 }),
    ]).flat();
    const first = fillJobs(empty(...jobs), members, NOBODY, {});
    expect(fillJobs(empty(...jobs), members, NOBODY, {})).toEqual(first);
    for (const j of jobs) {
      const places = jobPlaces(first, j, new Map(members.map((p) => [p.id, p])), NOBODY);
      expect(places.every((p) => p.id && !p.unusual && !p.doubled)).toBe(true);
    }
  });
});

describe('jobs and the roster', () => {
  const raid: RaidJobs = {
    jobs: [
      job('sheep', 'sheep', { name: 'Sheep', mark: 'Moon' }),
      job('kick', 'interrupt', { name: 'Kick', count: 2, inOrder: true, tip: 'Every cast' }),
    ],
    people: { sheep: ['a'], kick: ['gone', 'a'] },
  };
  const members = new Map([['a', who('a', 'Druid')]]);

  it('points out what is wrong', () => {
    const [sheep, kick] = raid.jobs as [Job, Job];
    expect(jobPlaces(raid, sheep, members, new Set(['a']))).toEqual([
      { id: 'a', lost: null, away: true, unusual: true, doubled: true },
    ]);
    expect(jobPlaces(raid, kick, members, NOBODY)[0]).toMatchObject({ id: null, lost: 'gone' });
  });

  it('lists one person’s jobs', () => {
    expect(jobsOf(raid, 'a')).toEqual([
      'Test Boss: Sheep (Moon)',
      'Test Boss: Kick, turn 2. Every cast',
    ]);
  });

  it('makes text that pings nobody', () => {
    const text = jobsText(raid, (id) => (id === 'a' ? '@everyone' : null));
    expect(text).toBe(
      'Test Boss\n- Sheep (Moon): @\u200beveryone\n- Kick: 1. open, 2. @\u200beveryone (Every cast)',
    );
    expect(jobRows(raid, (id) => id === 'a').map((r) => [r.turn, r.person])).toEqual([
      [null, 'a'],
      [1, null],
      [2, 'a'],
    ]);
  });

  it('switches to a newer list and keeps people and tonight’s jobs', () => {
    const extra = job('extra', null, { tonight: true });
    const tonight = { jobs: [...raid.jobs, extra], people: { ...raid.people, extra: ['a'] } };
    expect(listChanged(tonight, raid.jobs)).toBe(false);
    const list = [job('kick', 'interrupt', { count: 3 }), job('new', null)];
    expect(listChanged(tonight, list)).toBe(true);
    expect(switchToList(tonight, list).people).toEqual({
      kick: ['gone', 'a', null],
      new: [null],
      extra: ['a'],
    });
  });
});
