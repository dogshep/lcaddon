import { describe, expect, it } from 'vitest';
import { missingRegulars, type NightRecord, nudgeText, type Signup } from '../src/index.ts';
import { raid, reserve } from './people.ts';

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

/** Tuesdays at 8 PM Eastern, by week. `day` moves it, so 2 is Thursday. */
const time = (week: number, day = 0) =>
  new Date(Date.UTC(2027, 0, 6 + week * 7 + day, 1)).toISOString();

function night(startTime: string, raided: (string | Signup)[], type = 'hyjal-summit'): NightRecord {
  const people = raided.map((p) => (typeof p === 'string' ? person(p) : p));
  return {
    night: {
      id: startTime + type,
      title: 'Hyjal',
      startTime,
      eventId: '900000000000000001',
      status: 'finished',
      raids: [raid(type, 'r1', startTime)],
      raided: { r1: people.map((p) => p.id) },
    },
    signups: people,
    rosters: { slots: {}, benched: [] },
    known: [],
    filledIn: [],
    lockedSignups: [],
    sheets: [],
  };
}

function tonight(week: number, signups: Signup[] = [], type = 'hyjal-summit'): NightRecord {
  const record = night(time(week), [], type);
  const { raided: _, ...open } = record.night;
  return { ...record, night: { ...open, id: 'tonight', status: 'open' }, signups };
}

const names = (...args: Parameters<typeof missingRegulars>) =>
  missingRegulars(...args).regulars.map((p) => `${p.name} ${p.weeks}`);

describe('who is a regular', () => {
  it('takes 2 of the last 4 weeks, and skips weeks without a raid', () => {
    const nights = [
      night(time(0), ['old', 'edge']),
      night(time(1), ['old', 'edge', 'steady']),
      // No raid in week 2.
      night(time(3), ['steady']),
      night(time(4), ['once']),
      night(time(5), ['steady', 'edge']),
    ];
    expect(names(tonight(6), nights, {}, {})).toEqual(['edge 2', 'steady 3']);
    expect(missingRegulars(tonight(6), nights, {}, {}).weeks).toBe(4);
  });

  it('counts two nights in one week once', () => {
    const nights = [night(time(0), ['a']), night(time(1), ['b']), night(time(1, 2), ['b'])];
    expect(names(tonight(2), nights, {}, {})).toEqual([]);
  });

  it('needs only one raid while there is only one week, also for that Thursday', () => {
    const later = { ...tonight(0) };
    later.night = { ...later.night, startTime: time(0, 2) };
    expect(names(later, [night(time(0), ['a'])], {}, {})).toEqual(['a 1']);
    expect(missingRegulars(tonight(0), [], {}, {})).toEqual({
      weeks: 0,
      regulars: [],
      unlisted: [],
    });
  });

  it('only counts raids of the same size, and none after tonight', () => {
    const nights = [
      night(time(0), ['small'], 'barrow-deeps'),
      night(time(1), ['small'], 'barrow-deeps'),
      night(time(0), ['big']),
      night(time(1), ['big']),
      night(time(3), ['future']),
      night(time(4), ['future']),
    ];
    expect(raid('barrow-deeps', 'x').size).not.toBe(raid('hyjal-summit', 'x').size);
    expect(names(tonight(2), nights, {}, {})).toEqual(['big 2']);
    expect(names(tonight(2, [], 'barrow-deeps'), nights, {}, {})).toEqual(['small 2']);
  });
});

describe('who is missing', () => {
  const all = ['going', 'maybe', 'no', 'altonly', 'silent'];
  const nights = [night(time(0), all), night(time(1), all)];

  it('leaves out everyone who gave any answer, also with an alt', () => {
    const signups = [
      person('going'),
      person('maybe', { status: 'tentative' }),
      person('no', { status: 'absent' }),
      person('m1', { name: 'Other', altOf: 'altonly', alt: true, manual: true }),
    ];
    expect(names(tonight(2, signups), nights, {}, {})).toEqual(['silent 2']);
  });

  it('counts an alt for its main', () => {
    const alt = person('m1', { name: 'Other', altOf: 'main', alt: true, manual: true });
    const records = [night(time(0), ['main']), night(time(1), [alt])];
    expect(names(tonight(2), records, {}, {})).toEqual(['main 2']);
  });

  it('knows someone added by hand before who signs up tonight', () => {
    const byHand = person('m1', { name: 'Aldo Tank', manual: true });
    const records = [night(time(0), [byHand]), night(time(1), [byHand])];
    expect(names(tonight(2), records, { d1: 'Aldo Tank' }, {})).toEqual(['Aldo Tank 2']);
    expect(names(tonight(2, [person('d1')]), records, { d1: 'Aldo Tank' }, {})).toEqual([]);
  });

  it('says who reserved without signing up', () => {
    const record = tonight(2);
    const reserves = [{ ...reserve(1), character: 'Silent One', playerId: 'silent' }];
    record.sheets = [{ id: 's', reserves, refreshedAt: null, source: null, error: null }];
    const { regulars } = missingRegulars(record, nights, {}, {});
    expect(regulars.filter((p) => p.reserved).map((p) => p.id)).toEqual(['silent']);
  });

  it('leaves someone out until they raid regularly again', () => {
    const off = { silent: time(2) };
    const quiet = missingRegulars(tonight(2), nights, {}, off);
    expect(quiet.regulars.map((p) => p.id)).not.toContain('silent');
    expect(quiet.unlisted.map((p) => p.id)).toEqual(['silent']);
    const once = [...nights, night(time(2), ['silent'])];
    expect(missingRegulars(tonight(3), once, {}, off).unlisted.map((p) => p.id)).toEqual([
      'silent',
    ]);
    const twice = [...once, night(time(3), ['silent'])];
    expect(names(tonight(4), twice, {}, off)).toContain('silent 4');
  });
});

describe('the message to paste', () => {
  const at = { title: 'Hyjal Summit', startTime: time(0) };
  const people = [
    { id: 'a', name: 'Orla' },
    { id: 'b', name: '@everyone <@1>' },
  ];

  it('tags people, and never lets a name tag anyone', () => {
    const link = 'https://raid-helper.xyz/event/1';
    expect(
      nudgeText({ about: 'signup', night: at, people, tags: { a: '80' }, links: [link] }),
    ).toBe(
      `<@80> everyone 1 We don't have your signup for Hyjal Summit, Tue Jan 5, 8:00 PM Eastern. Can you make it? Please sign up either way: ${link}`,
    );
  });

  it('asks for an answer when there is no signup, and for reserves', () => {
    const base = { night: at, people: people.slice(0, 1), tags: {} };
    expect(nudgeText({ ...base, about: 'signup', links: [] })).toBe(
      "Orla We don't have your signup for Hyjal Summit, Tue Jan 5, 8:00 PM Eastern. Can you make it? Please answer here either way.",
    );
    expect(nudgeText({ ...base, about: 'reserves', links: ['https://softres.it/raid/x'] })).toBe(
      "Orla You're signed up for Hyjal Summit, Tue Jan 5, 8:00 PM Eastern, but have no soft reserves yet: https://softres.it/raid/x",
    );
  });
});
