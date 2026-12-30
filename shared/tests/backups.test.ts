import { describe, expect, it } from 'vitest';
import {
  type Backups,
  backupChoices,
  type Person,
  type Raid,
  type Rosters,
  type SaveEntry,
  whoCouldSwitch,
} from '../src/index.ts';
import { raid, START } from './people.ts';

const PLAYS = {
  prot: ['Warrior', 'Protection', 'tank'],
  fury: ['Warrior', 'Fury', 'melee'],
  bear: ['Druid', 'Guardian', 'tank'],
  tree: ['Druid', 'Restoration', 'healer'],
  ret: ['Paladin', 'Retribution', 'melee'],
  hunter: ['Hunter', 'Marksmanship', 'ranged'],
} as const;

function person(id: string, plays: keyof typeof PLAYS, more: Partial<Person> = {}): Person {
  const [className, spec, role] = PLAYS[plays];
  const status = 'going';
  return {
    id,
    name: id,
    className,
    spec,
    role,
    status,
    order: 0,
    character: null,
    reserves: [],
    ...more,
  };
}

const small = (id: string, startTime = START) => ({
  ...raid('hyjal-summit', id, startTime),
  targets: { tanks: { min: 1, max: 2 }, healers: { min: 1, max: 2 }, buffs: [] as string[] },
});

const PROT = [{ className: 'Warrior' as const, spec: 'Protection' }];
const BEAR = [{ className: 'Druid' as const, spec: 'Guardian' }];

/** `spots` lists who is in each raid. A star after a name means pinned. */
function look(
  people: Person[],
  spots: Record<string, string[]>,
  backups: Backups,
  more: {
    raids?: Raid[];
    benched?: string[];
    away?: string[];
    saves?: SaveEntry[];
  } = {},
) {
  const slots = Object.fromEntries(
    Object.entries(spots).map(([id, list]) => [
      id,
      list.map((x) => ({ id: x.replace(/\*$/, ''), pinned: x.endsWith('*') })),
    ]),
  );
  const rosters: Rosters = { slots, benched: more.benched ?? [] };
  const raids = more.raids ?? [small('r1'), small('r2')];
  const { saves = [], away = [] } = more;
  return whoCouldSwitch({ raids, people, rosters, saves, backups, away: new Set(away) });
}

const listed = (result: ReturnType<typeof look>, id = 'r1', role = 'tank') =>
  result[id]?.find((s) => s.role === role)?.switches.map((x) => x.person.id);

describe('what officers can tick', () => {
  const specs = (plays: keyof typeof PLAYS) => backupChoices(person('a', plays)).map((s) => s.spec);
  it('is every spec in another role that a raid may need from them', () => {
    expect(specs('fury')).toEqual(['Protection']);
    expect(specs('ret')).toEqual(['Holy', 'Protection']);
    expect(specs('tree')).toEqual(['Balance', 'Feral', 'Guardian']);
    expect(specs('bear')).toEqual(['Restoration']);
    expect(specs('hunter')).toEqual([]);
    expect(backupChoices({ className: null, spec: null, role: null })).toEqual([]);
  });
});

describe('who could switch', () => {
  it('says nothing about raids with enough, or with nobody in them', () => {
    const people = [person('a', 'prot'), person('b', 'tree'), person('c', 'fury')];
    expect(look(people, { r1: ['a', 'b', 'c'] }, { c: PROT })).toEqual({ r1: [], r2: [] });
  });

  it('lists people in the raid, then without one, then in another raid', () => {
    const people = [
      person('other', 'fury', { order: 1 }),
      person('out', 'fury', { order: 2 }),
      person('maybe', 'fury', { order: 3, status: 'tentative' }),
      person('here', 'fury', { order: 4 }),
      person('unmarked', 'fury'),
      person('t', 'prot'),
      person('h', 'tree'),
      person('h2', 'tree'),
    ];
    const all = { other: PROT, out: PROT, maybe: PROT, here: PROT };
    const result = look(
      people,
      { r1: ['maybe', 'here', 'unmarked', 'h'], r2: ['other', 't', 'h2'] },
      all,
    );
    expect(listed(result)).toEqual(['here', 'maybe', 'out', 'other']);
    expect(result.r1?.[0]).toMatchObject({ role: 'tank', short: 1, ready: [] });
    expect(result.r1?.[0]?.switches.map((x) => x.from?.id)).toEqual(['r1', 'r1', undefined, 'r2']);
  });

  it('names buffs a switch would cost, and puts those people later', () => {
    const r1 = { ...small('r1'), targets: { ...small('r1').targets, buffs: ['crit-aura'] } };
    const cat = person('cat', 'tree', { spec: 'Feral', role: 'melee', order: 1 });
    const people = [person('t', 'prot'), cat, person('ret', 'ret', { order: 2 })];
    const backups: Backups = {
      cat: [{ className: 'Druid', spec: 'Restoration' }],
      ret: [{ className: 'Paladin', spec: 'Holy' }],
    };
    const result = look(people, { r1: ['t', 'cat', 'ret'] }, backups, { raids: [r1] });
    const [first, second] = result.r1?.[0]?.switches ?? [];
    expect([first?.person.id, first?.loses]).toEqual(['ret', []]);
    expect([second?.person.id, second?.loses.map((b) => b.id)]).toEqual(['cat', ['crit-aura']]);
  });

  it('never takes a healer the raid needs', () => {
    const one = [person('h', 'tree'), person('c', 'hunter')];
    expect(listed(look(one, { r1: ['h', 'c'] }, { h: BEAR }))).toEqual([]);
    const two = [...one, person('h2', 'tree')];
    expect(listed(look(two, { r1: ['h', 'c', 'h2'] }, { h: BEAR }))).toEqual(['h']);
  });

  it('lists a person for both roles when both are missing', () => {
    const both = [...BEAR, { className: 'Druid' as const, spec: 'Restoration' }];
    const cat = person('cat', 'tree', { spec: 'Feral', role: 'melee' });
    const result = look([cat], { r1: ['cat'] }, { cat: both });
    expect(listed(result, 'r1', 'tank')).toEqual(['cat']);
    expect(listed(result, 'r1', 'healer')).toEqual(['cat']);
  });

  it('only counts specs of the class they signed up with', () => {
    expect(listed(look([person('a', 'ret')], { r1: ['a'] }, { a: PROT }))).toEqual([]);
  });

  it('does not count or suggest people who are not coming', () => {
    const people = [
      person('t', 'prot'),
      person('h', 'tree'),
      person('a', 'fury'),
      person('b', 'fury'),
    ];
    const spots = { r1: ['t', 'h', 'a', 'b'] };
    const result = look(people, spots, { a: PROT, b: PROT }, { away: ['t', 'a'] });
    expect(result.r1?.[0]).toMatchObject({ role: 'tank', short: 1, away: ['t'] });
    expect(listed(result)).toEqual(['b']);
  });

  it('leaves out people taken out, saved or pinned elsewhere, or playing an alt', () => {
    const people = [
      person('h', 'tree'),
      person('benched', 'fury'),
      person('saved', 'fury'),
      person('pinned', 'fury'),
      person('main', 'fury'),
      person('alt', 'hunter', { alt: true, altOf: 'main' }),
      person('t', 'prot'),
      person('h2', 'tree'),
    ];
    const backups = { benched: PROT, saved: PROT, pinned: PROT, main: PROT };
    const saves: SaveEntry[] = [
      { id: 'saved', className: 'Warrior', typeId: 'hyjal-summit', raid: 'r2', nightId: 'x' },
    ];
    const spots = { r1: ['h'], r2: ['pinned*', 'alt', 't', 'h2'] };
    expect(listed(look(people, spots, backups, { benched: ['benched'], saves }))).toEqual([]);
  });

  it('leaves out a character already in the same kind of raid later that night', () => {
    const later = small('late', '2027-01-06T03:00:00.000Z');
    const people = [person('h', 'tree'), person('a', 'fury')];
    const spots = { r1: ['h'], late: ['a'] };
    expect(listed(look(people, spots, { a: PROT }, { raids: [small('r1'), later] }))).toEqual([]);
  });

  it('names people elsewhere who already play the role and can be spared', () => {
    const people = [
      person('h', 'tree'),
      person('switched', 'prot'),
      person('t', 'prot'),
      person('h2', 'tree'),
      person('free', 'bear'),
    ];
    const ready = (r2: string[]) =>
      look(people, { r1: ['h'], r2 }, {}).r1?.[0]?.ready.map((x) => x.person.id);
    expect(ready(['switched', 't', 'h2'])).toEqual(['switched', 't', 'free']);
    expect(ready(['t', 'h2'])).toEqual(['switched', 'free']);
  });
});

describe('spare healers in a 10-player raid', () => {
  const people = ['a', 'b', 'c'].map((id) => person(id, 'tree'));
  const backups = { c: [{ className: 'Druid' as const, spec: 'Balance' }] };
  const at = (typeId: string, who = people) =>
    look(who, { x: ['a', 'b', 'c'] }, backups, { raids: [raid(typeId, 'x')] }).x?.find(
      (s) => s.role === 'damage',
    );

  it('names who could play damage', () => {
    expect(at('barrow-deeps')).toMatchObject({ short: 1 });
    expect(at('barrow-deeps')?.switches.map((s) => [s.person.id, s.to.spec])).toEqual([
      ['c', 'Balance'],
    ]);
    const switched = people.map((p) => (p.id === 'c' ? { ...p, role: 'ranged' as const } : p));
    expect(at('barrow-deeps', switched)).toBeUndefined();
    expect(at('hyjal-summit')).toBeUndefined();
  });
});
