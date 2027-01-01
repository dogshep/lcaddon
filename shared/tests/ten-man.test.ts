import { describe, expect, it } from 'vitest';
import {
  type AnotherRaid,
  fits,
  missedTenMan,
  type NightRecord,
  type Signup,
  tenManWaiting,
} from '../src/index.ts';
import { raid } from './people.ts';

const person = (id: string, more: Partial<Signup> = {}): Signup => ({
  id,
  name: id,
  className: 'Mage',
  spec: 'Fire',
  role: 'ranged',
  status: 'going',
  order: 0,
  ...more,
});

/** Nights from Sunday, January 10, 2027 on. */
const time = (day: number) => new Date(Date.UTC(2027, 0, 11 + day, 1)).toISOString();

function night(
  day: number,
  signups: (string | Signup)[],
  rostered: string[] = [],
  type = 'barrow-deeps',
): NightRecord {
  return {
    night: {
      id: `${day}${type}`,
      title: 'Barrow Deeps',
      startTime: time(day),
      eventId: '900000000000000001',
      status: 'open',
      raids: [raid(type, 'r1', time(day))],
    },
    signups: signups.map((p) => (typeof p === 'string' ? person(p) : p)),
    rosters: { slots: { r1: rostered.map((id) => ({ id, pinned: false })) }, benched: [] },
    known: [],
    filledIn: [],
    lockedSignups: [],
    sheets: [],
  };
}

const names = (nights: NightRecord[]) => tenManWaiting(nights, {}).waiting.map((p) => p.name);

describe('who has no 10-player spot this week', () => {
  it('lists each person once, unless they have a spot on any night', () => {
    const view = tenManWaiting(
      [night(1, ['ana', 'cal'], []), night(0, ['ana', 'bo', 'cal'], ['bo'])],
      {},
    );
    expect(view).toMatchObject({ nights: 2, withRosters: 1 });
    expect(view.waiting.map((p) => p.name)).toEqual(['ana', 'cal']);
    expect(view.waiting[0]?.starts).toEqual([time(0), time(1)]);
    expect(names([night(0, ['ana'], []), night(1, ['ana'], ['ana'])])).toEqual([]);
  });

  it('keeps tentative and bench apart, and leaves absence out', () => {
    const view = tenManWaiting(
      [
        night(0, [
          person('late', { status: 'late' }),
          person('maybe', { status: 'tentative' }),
          person('bench', { status: 'bench' }),
          person('away', { status: 'absent' }),
          person('both', { status: 'tentative' }),
        ]),
        night(1, ['both']),
      ],
      {},
    );
    expect(view.waiting.map((p) => p.name)).toEqual(['both', 'late']);
    expect(view.waiting[0]?.starts).toEqual([time(1)]);
    expect(view.maybe.map((p) => p.name)).toEqual(['bench', 'maybe']);
  });

  it('ignores other sizes and loot-only nights', () => {
    const lootOnly = night(2, ['loot']);
    lootOnly.night.lootOnly = true;
    const nights = [night(0, ['ana'], []), night(1, ['big'], ['ana'], 'hyjal-summit'), lootOnly];
    expect(names(nights)).toEqual(['ana']);
    expect(tenManWaiting(nights, {}).nights).toBe(1);
  });

  it('counts a spot for any character, and not one that was cancelled', () => {
    const alt = person('alt', { altOf: 'main', className: 'Priest', role: 'healer' });
    expect(names([night(0, ['main', alt], ['alt'])])).toEqual([]);
    expect(
      names([night(0, [person('ana', { status: 'absent' })], ['ana']), night(1, ['ana'])]),
    ).toEqual(['ana']);
  });

  it('goes by who raided once a night is finished', () => {
    const done = night(0, ['planned', 'filled'], ['planned']);
    done.night.status = 'finished';
    done.night.raided = { r1: ['filled'] };
    expect(names([done])).toEqual(['planned']);
  });

  it('joins someone added by hand to their signup on another night', () => {
    const nights = [
      night(0, [person('hand', { name: 'Ana Reed', manual: true })], ['hand']),
      night(1, ['discord']),
    ];
    expect(tenManWaiting(nights, { discord: 'Ana Reed' }).waiting).toEqual([]);
  });

  it('puts tanks first, then healers', () => {
    const view = [
      night(0, ['dps', person('heal', { role: 'healer' }), person('tank', { role: 'tank' })]),
    ];
    expect(names(view)).toEqual(['tank', 'heal', 'dps']);
  });
});

describe('whether another 10-player raid could be filled', () => {
  const before = new Date('2027-01-01T00:00:00.000Z');
  const many = (role: Signup['role'], n: number, more: Partial<Signup> = {}) =>
    Array.from({ length: n }, (_, i) =>
      person(`${role}${more.status ?? ''}${i}`, { role, ...more }),
    );
  /** The first 10 signups have the raid, so the answer is about the rest. */
  const taken = many('ranged', 10, { status: 'late' });
  const ask = (left: Signup[], backups = {}, rostered = taken.map((p) => p.id)) =>
    tenManWaiting([night(0, [...taken, ...left], rostered)], {}, backups, before);
  const answer = (left: Signup[], backups = {}) => ask(left, backups).another[0] as AnotherRaid;
  const full = [...many('tank', 2), ...many('healer', 2), ...many('melee', 6)];

  it('needs 2 tanks, 2 healers and 10 people', () => {
    expect(fits(answer(full))).toBe(true);
    expect(answer(full.slice(1))).toMatchObject({ short: { tank: 1, healer: 0, damage: 0 } });
  });

  it('never fills a damage spot with a third healer', () => {
    const view = answer([...many('tank', 2), ...many('healer', 5), ...many('melee', 3)]);
    expect(view.short).toEqual({ tank: 0, healer: 0, damage: 3 });
  });

  it('asks someone to switch only when it must', () => {
    const left = [
      ...many('tank', 1),
      ...many('healer', 2),
      ...many('melee', 7, { className: 'Warrior' }),
    ];
    const backups = { melee3: [{ className: 'Warrior', spec: 'Protection' }] };
    expect(answer(left, backups).switches).toEqual([{ name: 'melee3', role: 'tank' }]);
    expect(answer(full, backups).switches).toEqual([]);
  });

  it('only mentions tentative people', () => {
    const view = answer([...full.slice(1), ...many('tank', 1, { status: 'tentative' })]);
    expect(fits(view)).toBe(false);
    expect(view.tentative).toBe(1);
  });

  it('waits for saved rosters, and leaves out evenings that have started', () => {
    expect(ask(full, {}, [])).toMatchObject({ unsaved: 1, another: [] });
    const later = new Date('2027-02-01T00:00:00.000Z');
    expect(tenManWaiting([night(0, full, [])], {}, {}, later)).toMatchObject({
      unsaved: 0,
      another: [],
    });
  });
});

describe('who missed out last week', () => {
  const after = new Date(time(7));
  const missed = (nights: NightRecord[]) => [...missedTenMan(nights, {}, after)];

  it('is whoever wanted a spot on a night with rosters and got none', () => {
    const nights = [
      night(0, ['ana', 'bo', person('maybe', { status: 'tentative' })], ['bo']),
      night(1, ['ana', 'cal'], ['cal']),
    ];
    expect(missed(nights)).toEqual(['ana']);
  });

  it('says nothing about a night the planner has no rosters for', () => {
    expect(missed([night(0, ['ana'])])).toEqual([]);
  });
});
