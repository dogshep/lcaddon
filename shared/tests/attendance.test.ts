import { describe, expect, it } from 'vitest';
import {
  attendance,
  attendancePercent,
  type NightRecord,
  type Signup,
  type SignupStatus,
} from '../src/index.ts';
import { raid, reserve, twoHyjals } from './people.ts';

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
const as = (id: string, status: SignupStatus) => person(id, { status });
const spots = (...ids: string[]) => ids.map((id) => ({ id, pinned: false }));

function night(day: number, more: Partial<NightRecord> = {}): NightRecord {
  const { night: change, ...rest } = more;
  return {
    night: {
      id: `night-${day}`,
      title: 'Hyjal',
      startTime: `2027-01-${String(day).padStart(2, '0')}T01:00:00.000Z`,
      eventId: '900000000000000001',
      status: 'finished',
      raids: twoHyjals(),
      ...change,
    },
    signups: [],
    rosters: { slots: {}, benched: [] },
    known: [],
    filledIn: [],
    lockedSignups: [],
    sheets: [],
    ...rest,
  };
}

/** "raided", "benched" or "absent" by name, for one night. */
const results = (record: NightRecord, type: string | null = null) =>
  Object.fromEntries(
    attendance([record], {}, type).players.map((p) => [p.name, p.nights[record.night.id]]),
  );

describe('the counting rules', () => {
  it('tells raided, absent and benched apart, and leaves out what it cannot know', () => {
    const record = night(6, {
      signups: [
        person('here'),
        person('noshow'),
        person('nospot'),
        as('late', 'late'),
        as('bench', 'bench'),
        as('maybe', 'tentative'),
        as('declined', 'absent'),
        as('changed', 'absent'),
        as('satout', 'tentative'),
        person('stand-in'),
      ],
      known: [person('here'), person('noshow'), person('cancelled')],
      lockedSignups: [person('changed'), person('gone'), as('gone maybe', 'tentative')],
      rosters: { slots: { r1: spots('here', 'noshow', 'cancelled') }, benched: ['satout'] },
    });
    record.night.raided = { r1: ['here'], r2: ['stand-in'] };
    expect(results(record)).toEqual({
      here: { result: 'raided', why: 'Raided in r1' },
      'stand-in': { result: 'raided', why: 'Raided in r2, filled in' },
      noshow: { result: 'absent', why: "On the roster, didn't raid" },
      cancelled: { result: 'absent', why: 'Cancelled after getting a spot' },
      changed: { result: 'absent', why: 'Cancelled after the rosters were locked' },
      gone: { result: 'absent', why: 'Cancelled after the rosters were locked' },
      declined: { result: 'absent', why: 'Signed up as absent' },
      nospot: { result: 'benched', why: 'Signed up, no spot' },
      late: { result: 'benched', why: 'Signed up, no spot' },
      bench: { result: 'benched', why: 'Signed up, no spot' },
      satout: { result: 'benched', why: 'Benched by an officer' },
    });
  });

  it('only counts rosters on a night signed up for elsewhere', () => {
    const record = night(6, {
      signups: ['here', 'noshow', 'reserved', 'satout'].map((id) => person(id, { manual: true })),
      rosters: { slots: { r1: spots('here', 'noshow') }, benched: ['satout'] },
    });
    record.night.eventId = null;
    record.night.raided = { r1: ['here'] };
    expect(Object.entries(results(record)).map(([name, r]) => [name, r?.result])).toEqual([
      ['here', 'raided'],
      ['noshow', 'absent'],
      ['satout', 'benched'],
    ]);
  });

  it('counts someone moved to another raid once, as raided', () => {
    const record = night(6, {
      signups: [person('mover')],
      rosters: { slots: { r1: spots('mover') }, benched: [] },
    });
    record.night.raided = { r1: [], r2: ['mover'] };
    expect(results(record)).toEqual({
      mover: { result: 'raided', why: 'Raided in r2, filled in' },
    });
  });

  it('counts one kind of raid at a time', () => {
    const record = night(6, {
      signups: [person('hyjal'), person('both')],
      rosters: { slots: { r1: spots('hyjal', 'both'), ony: spots('both') }, benched: [] },
    });
    record.night.raids = [...twoHyjals(), raid('onyxias-lair', 'ony', '2027-01-06T04:00:00.000Z')];
    record.night.raided = { r1: ['hyjal', 'both'], ony: [] };
    expect(results(record).both?.result).toBe('raided');
    // Missing a 40-player raid is not held against anyone.
    expect(results(record, 'onyxias-lair')).toEqual({});
    record.night.raided = { r1: ['hyjal'], ony: [] };
    expect(results(record).both).toEqual({ result: 'absent', why: "On the roster, didn't raid" });
    expect(attendance([record], {}, 'barrow-deeps')).toEqual({ nights: [], players: [] });
  });
});

describe('one row per player', () => {
  it('counts an alt for the main', () => {
    const alt = person('alt', { manual: true, alt: true, altOf: 'main' });
    const first = night(6, {
      signups: [as('main', 'absent'), alt],
      rosters: { slots: { r1: spots('alt') }, benched: [] },
    });
    first.night.raided = { r1: ['alt'] };
    const second = night(8, { filledIn: [alt] });
    second.night.raided = { r1: ['alt'] };
    const { nights, players } = attendance([first, second], {}, null);
    expect(nights.map((n) => n.id)).toEqual(['night-8', 'night-6']);
    expect(players).toHaveLength(1);
    expect(players[0]).toMatchObject({
      id: 'main',
      name: 'main',
      nights: {
        'night-6': { result: 'raided', why: 'Raided in r1 on an alt' },
        'night-8': { result: 'raided' },
      },
    });
  });

  const byHand = person('m1', { name: 'Moro Ashfall', manual: true });
  const sheet = (playerId: string, ...names: string[]) => ({
    id: 's',
    reserves: names.map((character) => ({ ...reserve(1), playerId, character })),
    refreshedAt: null,
    source: null,
    error: null,
  });
  function rows(change: Partial<NightRecord>, characters = {}, hand = byHand) {
    const first = night(6, { signups: [hand] });
    first.night.raided = { r1: [hand.id] };
    const second = night(8, { signups: [person('d1', { name: 'Moro' })], ...change });
    second.night.raided = { r1: ['d1'] };
    return attendance([first, second], characters, null).players.map((p) => p.name);
  }

  it('joins someone added by hand by their full in-game name', () => {
    expect(rows({ sheets: [sheet('d1', 'Moro ashfall')] })).toEqual(['Moro']);
    expect(rows({}, { d1: 'Moro Ashfall' })).toEqual(['Moro']);
  });

  it('keeps two rows when in doubt', () => {
    const two = ['Moro', 'Moro Ashfall'];
    expect(rows({})).toEqual(two);
    // One of these may be a reserve for a friend.
    expect(rows({ sheets: [sheet('d1', 'Moro Ashfall', 'Dana Reed')] })).toEqual(two);
    // Both came on the same night, so they are two people.
    const together = { signups: [person('d1', { name: 'Moro' }), byHand] };
    expect(rows(together, { d1: 'Moro Ashfall' })).toEqual(two);
    // A first name alone could be anyone.
    const short = { ...byHand, name: 'Moro' };
    expect(rows({ sheets: [sheet('d1', 'Moro')] }, {}, short)).toEqual(['Moro', 'Moro']);
  });
});

describe('attendancePercent', () => {
  it('counts raided and benched nights, rounded down', () => {
    const player = {
      id: 'moro',
      name: 'Moro',
      className: null,
      nights: {
        a: { result: 'raided' as const, why: '' },
        b: { result: 'benched' as const, why: '' },
        c: { result: 'absent' as const, why: '' },
      },
    };
    const nights = ['a', 'b', 'c'].map((id) => ({ id, counts: true }));
    expect(attendancePercent(player, nights)).toBe(66);
    expect(attendancePercent(player, [...nights, { id: 'd', counts: true }])).toBe(50);
    // A 10 or 40-player night neither helps nor hurts.
    expect(attendancePercent(player, [...nights, { id: 'd', counts: false }])).toBe(66);
    expect(attendancePercent(player, [{ id: 'a', counts: false }])).toBeNull();
  });
});

describe('excused absences', () => {
  it('shows and leaves out an excused night, unless they raided', () => {
    const record = night(6, {
      signups: [person('came'), person('sick')],
      rosters: { slots: { r1: spots('came', 'sick') }, benched: [] },
      excuses: { came: {}, sick: { reason: 'flu' } },
    });
    record.night.raided = { r1: ['came'] };
    const { players, nights } = attendance([record], {}, null);
    const [came, sick] = players;
    expect(came?.nights['night-6']?.result).toBe('raided');
    expect(sick?.nights['night-6']).toEqual({
      result: 'excused',
      why: 'Excused: flu',
      excuse: 'sick',
    });
    expect(sick && attendancePercent(sick, nights)).toBeNull();
  });

  it('can excuse a night the person is nowhere on', () => {
    const first = night(6, { signups: [person('moro')] });
    first.night.raided = { r1: ['moro'] };
    const second = night(8, { excuses: { moro: {} } });
    const [moro] = attendance([first, second], {}, null).players;
    expect(moro?.nights['night-8']?.result).toBe('excused');
  });
});
