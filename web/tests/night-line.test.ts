import type { NightView } from '@raid/shared';
import { expect, test } from 'vitest';
import { nightLine, nightNotices } from '../src/night-line.ts';

const quiet = {
  error: '',
  conflict: false,
  picked: false,
  unsaved: false,
  search: false,
  you: false,
  notices: 0,
};
const busy = {
  error: 'No',
  conflict: true,
  picked: true,
  unsaved: true,
  search: true,
  you: true,
  notices: 2,
};

test.each([
  ['failed', busy],
  ['conflict', { ...busy, error: '' }],
  ['picked', { ...busy, error: '', conflict: false }],
  ['unsaved', { ...busy, error: '', conflict: false, picked: false }],
  ['search', { ...quiet, search: true, you: true, notices: 2 }],
  ['you', { ...quiet, you: true, notices: 2 }],
  ['notice', { ...quiet, notices: 2 }],
  ['quiet', quiet],
] as const)('the line can be %s', (line, now) => {
  expect(nightLine(now)).toBe(line);
});

const night = (over: object, officer: object | null = null) =>
  ({
    night: { status: 'locked', sheetMissing: false },
    flags: [],
    sheets: [],
    signupsError: null,
    jobsFailed: false,
    signups: [],
    gone: [],
    officer: officer && {
      unfinished: [],
      otherNights: {},
      discordPost: { sent: null },
      google: null,
      ...officer,
    },
    ...over,
  }) as unknown as NightView;

test('people who cancelled come before everything else that changed', () => {
  const flags = [
    { kind: 'new', name: 'Bree' },
    { kind: 'cancelled', name: 'Aldo' },
    { kind: 'cancelled', name: 'Cato' },
  ];
  const sites = night({ flags, signupsError: 'It did not answer', jobsFailed: true });
  const found = nightNotices(sites, false);
  expect(found.map((n) => n.id)).toEqual(['cancelled', 'new', 'sites', 'jobs']);
  expect(found[0]?.text).toContain('No longer coming: Aldo, Cato');
});

test('an officer hears about a character in two raids this week', () => {
  const person = (id: string, name: string) => ({ id, name });
  const monday = { id: 'm', startTime: '2027-01-05T01:00:00.000Z', typeId: 'barrow-deeps' };
  const view = (officer: object | null) =>
    night(
      {
        night: { status: 'open', raids: [{ id: 'r', typeId: 'barrow-deeps' }] },
        signups: [person('a', 'Aldo'), person('b', 'Bree'), person('c', 'Cato')],
        rosters: { slots: { r: [{ id: 'a' }, null, { id: 'b' }] }, benched: [] },
      },
      officer,
    );
  const otherNights = {
    a: [{ ...monday, placed: true }],
    b: [{ ...monday, placed: false }],
    c: [{ ...monday, placed: true }],
  };
  expect(nightNotices(view({ otherNights }), false).map((n) => n.text)).toEqual([
    expect.stringContaining('Also in the raid on Monday, January 4: Aldo.'),
  ]);
  expect(nightNotices(view(null), false)).toEqual([]);
});

test('only officers read about their own work', () => {
  const work = {
    unfinished: [{ id: 'n1', title: 'Hyjal', startTime: '2027-01-05T20:00:00-05:00' }],
    discordPost: { sent: { at: '', link: 'https://example.com', changed: true } },
    google: { link: '', writtenAt: null, error: 'It said no' },
  };
  const open = { night: { status: 'open', sheetMissing: true, signupBehind: true } };
  const ids = nightNotices(night(open, work), true).map((n) => n.id);
  expect(ids).toEqual(['sheet', 'signup', 'n1', 'discord', 'google']);
  expect(nightNotices(night(open), true).map((n) => n.id)).toEqual(['link']);
  expect(nightNotices(night(open), false)).toEqual([]);
});

test('an earlier night is only asked to be finished once it has started', () => {
  const text = (startTime: string) =>
    nightNotices(night({}, { unfinished: [{ id: 'n1', title: 'Hyjal', startTime }] }), false)[0]
      ?.text;
  expect(text('2000-01-04T20:00:00-05:00')).toContain('Finish it first');
  expect(text('2999-01-05T20:00:00-05:00')).toContain('comes first');
});
