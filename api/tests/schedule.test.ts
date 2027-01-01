import { type ActivityView, type NightView, RAID_TYPES, type ScheduleView } from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import { FakeRaidHelper } from './fake-raid-helper.ts';
import { EVENT, KEY, SERVER, type World, world } from './samples.ts';

const CHANNEL = '710000000000000001';
const SCHEDULE_KEY = 'made-up-schedule-key';

let w: World;
let raidHelper: FakeRaidHelper;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
const automatic = async (scheduleKey: string | null = SCHEDULE_KEY) =>
  handle(w.services, { method: 'POST', path: 'schedule/run', key: null, scheduleKey, body: {} });

/** What the hourly workflow does. */
async function hourlyCheck() {
  let posted = 0;
  let failed = 0;
  for (let i = 0; i < 10; i++) {
    const { body } = (await automatic()) as {
      body: { posted: number; failed: number; more: boolean };
    };
    posted += body.posted;
    failed += body.failed;
    if (!body.more) return { posted, failed };
  }
  throw new Error('The check never ends');
}

const see = async () => (await call('GET', 'schedule')).body as ScheduleView;
const on = async (date: string, id?: string) =>
  (await see()).dates.find((d) => d.date === date && (!id || d.weeklyId === id));

const raid = (patch = {}) => ({
  title: 'Hyjal Summit',
  typeId: 'hyjal-summit',
  raidCount: 2,
  weekday: 2,
  time: '20:00',
  opensWeekday: 5,
  opensTime: '18:00',
  text: '',
  reserveLimit: 2,
  discordLogin: false,
  channelLink: null,
  on: true,
  ...patch,
});
async function save(id: string, patch = {}) {
  return call('PUT', `schedule/raids/${id}`, { ...raid(patch), version: (await see()).version });
}
/** New weekly raids start paused, so turning one on takes a second save. */
async function add(id: string, patch = {}) {
  await save(id, patch);
  expect((await save(id, patch)).status).toBe(200);
}
const act = (id: string, date: string, action: string) =>
  call('POST', `schedule/raids/${id}/dates/${date}`, { action });
const at = (iso: string) => {
  w.clock = new Date(iso);
};

const BEFORE_FRIDAY = '2027-01-08T22:59:00Z';
const FRIDAY = '2027-01-08T23:17:00Z';

beforeEach(async () => {
  w = world();
  raidHelper = new FakeRaidHelper();
  w.services.raidHelper = raidHelper.call;
  w.services.scheduleKey = SCHEDULE_KEY;
  await call('POST', 'settings/discord', {
    eventLink: EVENT,
    channelLink: `https://discord.com/channels/${SERVER}/${CHANNEL}`,
    siteUrl: 'https://raids.example',
  });
  at(BEFORE_FRIDAY);
});

describe('posting the weekly raids', () => {
  it('posts Tuesday and Thursday on Friday evening, with one sheet for both', async () => {
    await add('thu', { weekday: 4 });
    await add('tue');
    expect(await hourlyCheck()).toEqual({ posted: 0, failed: 0 });
    expect(await on('2027-01-12')).toMatchObject({ state: 'planned' });
    at(FRIDAY);
    expect(await hourlyCheck()).toEqual({ posted: 2, failed: 0 });
    expect(raidHelper.posted.map((e) => [e.title, e.startTime])).toEqual([
      ['Hyjal Summit, Tue Jan 12', Date.parse('2027-01-13T01:00:00Z') / 1000],
      ['Hyjal Summit, Thu Jan 14', Date.parse('2027-01-15T01:00:00Z') / 1000],
    ]);
    expect(raidHelper.posted[1]?.softresId).toBeUndefined();
    expect(raidHelper.posted[1]?.description).toContain('https://softres.it/raid/Sheet0');
    const { nightId } = (await on('2027-01-14')) ?? {};
    const { night } = (await call('GET', `nights/${nightId}`)).body as NightView;
    expect(night.raids.map((r) => [r.name, r.sheetId])).toEqual([
      ['Raid 1', 'Sheet0'],
      ['Raid 2', 'Sheet0'],
    ]);
  });

  it('is in the activity log as the weekly schedule, whoever opened the page', async () => {
    await add('tue');
    at(FRIDAY);
    await call('POST', 'schedule/run');
    const { entries } = (await call('GET', 'activity')).body as ActivityView;
    expect(entries[0]).toMatchObject({
      who: { name: 'Weekly schedule' },
      text: 'posted the signup in Discord',
    });
    expect(entries.map((e) => `${e.who.name} ${e.text}`)).toContain(
      'Shared link turned on the weekly raid Hyjal Summit on Tuesday',
    );
  });

  it('posts each date once, however often it checks', async () => {
    await add('tue');
    at(FRIDAY);
    await Promise.all([automatic(), automatic(), automatic()]);
    await hourlyCheck();
    at('2027-01-10T00:17:00Z');
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(1);
    // The next week gets its own signup and sheet.
    at('2027-01-15T23:17:00Z');
    await hourlyCheck();
    expect(raidHelper.posted.map((e) => e.softresId)).toEqual(['Sheet0', 'Sheet1']);
  });

  it('posts once when an officer presses Create at the same moment', async () => {
    await add('tue');
    at(FRIDAY);
    const byHand = () =>
      call('POST', 'nights/post', {
        title: 'By hand',
        startTime: '2027-01-13T01:00:00.000Z',
        raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
        sheet: { kind: 'new', reserveLimit: 2, discordLogin: false },
      });
    await Promise.all([byHand(), automatic()]);
    expect(raidHelper.posted.length).toBeLessThanOrEqual(1);
    at('2027-01-09T00:17:00Z');
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(1);
  });

  it('starts paused, and posts nothing while paused', async () => {
    const { body } = await save('tue');
    expect((body as ScheduleView).raids[0]?.on).toBe(false);
    at(FRIDAY);
    expect(await hourlyCheck()).toEqual({ posted: 0, failed: 0 });
    expect(await on('2027-01-12')).toMatchObject({ state: 'paused' });
  });

  it('skips one date and gives Thursday its own sheet', async () => {
    await add('tue');
    await add('thu', { weekday: 4 });
    await act('tue', '2027-01-12', 'skip');
    at(FRIDAY);
    await hourlyCheck();
    expect(raidHelper.posted.map((e) => [e.title, e.softresId])).toEqual([
      ['Hyjal Summit, Thu Jan 14', 'Sheet0'],
    ]);
    expect(await on('2027-01-12')).toMatchObject({ state: 'skipped' });
    expect(await on('2027-01-19')).toMatchObject({ state: 'planned' });
    await act('tue', '2027-01-12', 'unskip');
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(2);
  });

  it('keeps one sheet for the week when Thursday was posted first', async () => {
    await add('thu', { weekday: 4 });
    at(FRIDAY);
    await hourlyCheck();
    await add('tue');
    await hourlyCheck();
    expect(raidHelper.posted.map((e) => e.softresId)).toEqual(['Sheet0', undefined]);
    expect(raidHelper.posted[1]?.description).toContain('https://softres.it/raid/Sheet0');
  });

  it('gives a raid on any other day its own sheet, without waiting for Tuesday', async () => {
    await add('tue');
    await add('sat', { weekday: 6, opensWeekday: 1 });
    raidHelper.mode = 'refuses';
    at('2027-01-11T23:17:00Z');
    await hourlyCheck();
    expect(await on('2027-01-16')).toMatchObject({ state: 'failed' });
    raidHelper.mode = 'fine';
    at('2027-01-12T00:17:00Z');
    expect(await hourlyCheck()).toEqual({ posted: 2, failed: 0 });
    expect(raidHelper.posted.map((e) => e.softresId)).toEqual(['Sheet0', 'Sheet1']);
  });

  it('posts a date early when an officer asks, then never again', async () => {
    await save('tue');
    expect((await act('tue', '2027-01-12', 'post')).status).toBe(200);
    expect((await act('tue', '2027-01-12', 'post')).status).toBe(200);
    await save('tue');
    at(FRIDAY);
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(1);
    expect((await act('tue', '2027-01-13', 'post')).status).toBe(404);
  });

  it('uses changes for the next signup only', async () => {
    await add('tue');
    at(FRIDAY);
    await hourlyCheck();
    const channel = '710000000000000002';
    await save('tue', {
      time: '19:30',
      channelLink: `https://discord.com/channels/${SERVER}/${channel}`,
    });
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(1);
    at('2027-01-15T23:17:00Z');
    await hourlyCheck();
    expect(raidHelper.posted[1]?.startTime).toBe(Date.parse('2027-01-20T00:30:00Z') / 1000);
    expect(raidHelper.sent[1]?.path).toContain(channel);
  });

  it('counts a night an officer already planned for that day', async () => {
    await call('POST', 'nights/post', {
      title: 'By hand',
      startTime: '2027-01-13T02:17:00.000Z',
      raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
      sheet: { kind: 'new', reserveLimit: 2, discordLogin: false },
    });
    await add('tue');
    at(FRIDAY);
    await hourlyCheck();
    expect(raidHelper.posted.map((e) => e.title)).toEqual(['By hand']);
    expect(await on('2027-01-12')).toMatchObject({ state: 'posted' });
  });

  it('does not bring back a night an officer deleted', async () => {
    await add('tue');
    at(FRIDAY);
    await hourlyCheck();
    await call('DELETE', `nights/${(await on('2027-01-12'))?.nightId}`);
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(1);
    expect(await on('2027-01-12')).toMatchObject({ state: 'posted', nightId: null });
  });
});

it('still posts a raid on a day that has loot from another run', async () => {
  await add('hyjal');
  at('2027-01-13T00:30:00Z');
  await call('POST', 'loot', { typeId: 'hyjal-summit', date: '2027-01-12' });
  at(FRIDAY);
  expect(await hourlyCheck()).toEqual({ posted: 1, failed: 0 });
});

describe('when something goes wrong', () => {
  it('says why, keeps Thursday waiting, and tries again', async () => {
    await add('tue');
    await add('thu', { weekday: 4 });
    raidHelper.mode = 'refuses';
    at(FRIDAY);
    expect(await hourlyCheck()).toEqual({ posted: 0, failed: 1 });
    expect((await on('2027-01-12'))?.reason).toContain('missing permission');
    expect(await on('2027-01-14')).toMatchObject({ state: 'waiting' });
    raidHelper.mode = 'fine';
    at('2027-01-09T00:17:00Z');
    expect(await hourlyCheck()).toEqual({ posted: 2, failed: 0 });
    expect(await on('2027-01-12')).toMatchObject({ state: 'posted', reason: null });
  });

  it('does not let one raid hold up another', async () => {
    await add('tue', {
      channelLink: `https://discord.com/channels/${SERVER}/710000000000000003`,
    });
    await add('ony', { typeId: 'onyxias-lair', weekday: 3, raidCount: 1 });
    w.services.raidHelper = async (method, path, options) =>
      path.includes('710000000000000003')
        ? { status: 404, text: '{"reason":"unknown channel"}' }
        : raidHelper.call(method, path, options);
    at(FRIDAY);
    expect(await hourlyCheck()).toEqual({ posted: 1, failed: 1 });
  });

  it('finds a signup whose reply was lost, instead of posting another', async () => {
    await add('tue');
    raidHelper.mode = 'lost reply';
    at(FRIDAY);
    expect(await hourlyCheck()).toEqual({ posted: 0, failed: 1 });
    expect(await on('2027-01-12')).toMatchObject({ state: 'unsure' });
    raidHelper.mode = 'fine';
    // Even after an officer renames the raid.
    await save('tue', { title: 'New name' });
    at('2027-01-09T00:17:00Z');
    expect(await hourlyCheck()).toEqual({ posted: 1, failed: 0 });
    expect(raidHelper.posted).toHaveLength(1);
  });

  it('links a signup from an officer’s Create button whose reply was lost', async () => {
    raidHelper.mode = 'lost reply';
    await call('POST', 'nights/post', {
      title: 'By hand',
      startTime: '2027-01-13T01:00:00.000Z',
      raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
      sheet: { kind: 'new', reserveLimit: 2, discordLogin: false },
    });
    raidHelper.mode = 'fine';
    await add('tue');
    at(FRIDAY);
    await hourlyCheck();
    expect(raidHelper.posted).toHaveLength(1);
    expect((await on('2027-01-12'))?.nightId).toBeTruthy();
  });

  it('marks a raid missed once it has started', async () => {
    await add('tue');
    raidHelper.mode = 'refuses';
    at(FRIDAY);
    await hourlyCheck();
    raidHelper.mode = 'fine';
    at('2027-01-13T01:17:00Z');
    expect(await hourlyCheck()).toEqual({ posted: 0, failed: 0 });
    expect(await on('2027-01-12')).toMatchObject({ state: 'missed' });
  });

  it('warns when the automatic check stops', async () => {
    await add('tue');
    expect((await see()).checkStopped).toBe(true);
    // An officer opening the page is not the automatic check.
    await call('POST', 'schedule/run');
    expect((await see()).checkStopped).toBe(true);
    await hourlyCheck();
    expect((await see()).checkStopped).toBe(false);
    at('2027-01-10T00:00:00Z');
    expect((await see()).checkStopped).toBe(true);
  });
});

describe('who can use the schedule', () => {
  it('lets the schedule key run the check and nothing else', async () => {
    expect((await automatic('wrong')).status).toBe(401);
    expect((await automatic(null)).status).toBe(401);
    for (const [method, path] of [
      ['GET', 'schedule'],
      ['DELETE', 'schedule/raids/tue'],
      ['GET', 'nights'],
    ] as const) {
      const as = { method, path, body: undefined };
      const reply = await handle(w.services, { ...as, key: null, scheduleKey: SCHEDULE_KEY });
      expect(reply.status).toBe(401);
      expect((await handle(w.services, { ...as, key: SCHEDULE_KEY })).status).toBe(401);
    }
    w.services.scheduleKey = '';
    expect((await automatic('')).status).toBe(401);
  });

  it('replies to the check with counts only', async () => {
    await add('tue');
    at(FRIDAY);
    expect((await automatic()).body).toEqual({ posted: 1, failed: 0, more: true });
  });

  it('refuses what cannot work', async () => {
    await add('tue');
    expect((await save('again')).status).toBe(400);
    expect((await save('x', { weekday: 3, time: '25:00' })).status).toBe(400);
    expect((await save('x', { weekday: 3, typeId: 'nothing' })).status).toBe(400);
    const other = `https://discord.com/channels/720000000000000001/${CHANNEL}`;
    expect((await save('x', { weekday: 3, channelLink: other })).status).toBe(400);
    const stale = await call('PUT', 'schedule/raids/tue', { ...raid(), version: 'old' });
    expect(stale.status).toBe(409);
  });
});

describe('moving on to a new raid', () => {
  it('needs only a new entry in the raid list, even without a sheet', async () => {
    const [first] = RAID_TYPES;
    if (!first) throw new Error('There are no raids');
    RAID_TYPES.push({ ...first, id: 'new-raid', name: 'New Raid', softres: null });
    try {
      await add('tue', { typeId: 'new-raid', title: 'New Raid' });
      at(FRIDAY);
      expect(await hourlyCheck()).toEqual({ posted: 1, failed: 0 });
      expect(raidHelper.posted[0]).toMatchObject({ title: 'New Raid, Tue Jan 12' });
      const { nightId } = (await on('2027-01-12')) ?? {};
      const { night } = (await call('GET', `nights/${nightId}`)).body as NightView;
      expect(night.sheetMissing).toBe(true);
      const rosters = await call('POST', `nights/${nightId}/split`);
      expect(rosters.status).toBe(200);
    } finally {
      RAID_TYPES.pop();
    }
  });
});

describe('pinging a role when signups post', () => {
  const mentions = () =>
    raidHelper.sent.map(
      (p) => (p.body.advancedSettings as { mentions?: string } | undefined)?.mentions,
    );
  const ping = async (text: string) =>
    call('PUT', 'schedule/ping', { ping: text, version: (await see()).version });
  const bothDays = async () => {
    await add('tue');
    await add('thu', { weekday: 4 });
    at(FRIDAY);
  };

  it('says nothing about mentions until a role is named', async () => {
    await bothDays();
    await hourlyCheck();
    expect(mentions()).toEqual([undefined, undefined]);
  });

  it('pings once when two signups post together', async () => {
    expect((await ping(' @Made-up Raiders, Helpers ,')).body.ping).toBe('Made-up Raiders,Helpers');
    await bothDays();
    await hourlyCheck();
    expect(mentions()).toEqual(['Made-up Raiders,Helpers', 'none']);
  });

  it('waits a full 24 hours before it pings again', async () => {
    await ping('Made-up Raiders');
    await add('tue');
    await add('thu', { weekday: 4 });
    at(FRIDAY);
    await act('tue', '2027-01-12', 'post');
    at('2027-01-09T23:16:00Z');
    await act('thu', '2027-01-14', 'post');
    at('2027-01-16T23:17:00Z');
    await hourlyCheck();
    expect(mentions().slice(0, 3)).toEqual(['Made-up Raiders', 'none', 'Made-up Raiders']);
  });

  it.each([
    ['10:59 PM', '2027-01-09T03:59:00Z', 'Made-up Raiders'],
    ['11 PM', '2027-01-09T04:00:00Z', 'none'],
    ['7:59 AM', '2027-01-09T12:59:00Z', 'none'],
    ['8 AM', '2027-01-09T13:00:00Z', 'Made-up Raiders'],
    // Daylight saving moves Eastern time an hour.
    ['11 PM in summer', '2027-07-10T03:00:00Z', 'none'],
  ])('posting at %s Eastern', async (_, time, expected) => {
    await ping('Made-up Raiders');
    await add('tue');
    at(time);
    await hourlyCheck();
    expect(mentions()).toEqual([expected]);
  });

  it('keeps the next daytime ping after a quiet night', async () => {
    await ping('Made-up Raiders');
    await add('tue');
    await add('thu', { weekday: 4 });
    at('2027-01-09T04:30:00Z');
    await act('tue', '2027-01-12', 'post');
    at('2027-01-09T14:00:00Z');
    await act('thu', '2027-01-14', 'post');
    expect(mentions()).toEqual(['none', 'Made-up Raiders']);
  });

  it('keeps the ping for the next try when Raid-Helper refuses', async () => {
    await ping('Made-up Raiders');
    await add('tue');
    at(FRIDAY);
    raidHelper.mode = 'refuses';
    await hourlyCheck();
    raidHelper.mode = 'fine';
    at('2027-01-08T23:47:00Z');
    await hourlyCheck();
    expect(mentions()).toEqual(['Made-up Raiders', 'Made-up Raiders']);
  });

  it('keeps the role when weekly raids change, and notes it in the activity log', async () => {
    await ping('Made-up Raiders');
    await add('tue');
    await call('DELETE', 'schedule/raids/tue');
    expect((await see()).ping).toBe('Made-up Raiders');
    await ping('');
    const { body } = await call('GET', 'activity');
    const log = JSON.stringify(body as ActivityView);
    expect(log).toContain('changed the role pinged for signups');
    expect(log).toContain('stopped pinging a role for signups');
  });
});
