import type { ActivityView, HomeView, NightView, SettingsView, TrophiesView } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import type { SignupsRecord } from '../src/nights/records.ts';
import { handle } from '../src/router.ts';
import { EVENT, KEY, type World, world } from './samples.ts';

let w: World;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  w.clock = new Date(w.clock.getTime() + 1);
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
async function ok<T>(...args: Parameters<typeof call>): Promise<T> {
  const reply = await call(...args);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}
const home = () => ok<HomeView>('GET', 'home', undefined, null);
const newest = async () => (await ok<ActivityView>('GET', 'activity')).entries[0]?.text;

const LOGS = { name: 'Logs', url: 'https://example.com/logs' };
const NEWS = { name: 'News', url: 'https://example.com/news' };
const RUN = {
  game: 'sod',
  title: 'Example run',
  result: '45:06',
  detail: null,
  month: null,
  url: null,
};

beforeEach(() => {
  w = world([{ n: 1, name: 'Aldo', spec: 'Protection' }]);
});

it('sends anyone these fields of a night and nothing else', async () => {
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    eventLink: EVENT,
    raids: [
      { typeId: 'hyjal-summit', name: 'Raid 1', sheetLink: 'Ab12Cd34' },
      { typeId: 'hyjal-summit', name: 'Raid 2', sheetLink: 'Ab12Cd34' },
      { typeId: 'hyjal-summit', name: 'Raid 3', sheetLink: 'Zz98Yy76' },
    ],
  });
  const { night } = await ok<NightView>('GET', `nights/${id}`);
  w.clock = new Date(night.startTime);
  expect(await home()).toEqual({
    nights: [
      {
        id,
        title: night.title,
        startTime: night.startTime,
        eventId: EVENT,
        signedUp: 1,
        sheets: [
          { id: 'Ab12Cd34', raids: ['Raid 1', 'Raid 2'] },
          { id: 'Zz98Yy76', raids: ['Raid 3'] },
        ],
      },
    ],
    links: [],
    trophies: [],
  });
});

it('counts who is coming, with people added by hand and without absences', async () => {
  w = world([
    { n: 1, name: 'Aldo', spec: 'Protection' },
    { n: 2, name: 'Bree', spec: 'Holy1' },
  ]);
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    eventLink: EVENT,
    raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
  });
  const { night } = await ok<NightView>('GET', `nights/${id}`);
  w.clock = new Date(night.startTime);
  await ok('POST', `nights/${id}/signups`, { name: 'Bo', className: 'Mage', spec: 'Fire' });
  expect((await home()).nights[0]?.signedUp).toBe(3);

  const saved = await w.services.store.get<SignupsRecord>('signups', id);
  if (!saved) throw new Error('No signups were saved');
  const [first, ...rest] = saved.value.imported;
  if (!first) throw new Error('Nobody was imported');
  const imported = [{ ...first, status: 'absent' as const }, ...rest];
  await w.services.store.put('signups', id, { ...saved.value, imported }, saved.version);
  expect((await home()).nights[0]?.signedUp).toBe(2);
});

it('does not say nobody signed up when the signups were never read', async () => {
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    eventLink: EVENT,
    raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
  });
  const { night } = await ok<NightView>('GET', `nights/${id}`);
  w.clock = new Date(night.startTime);
  await w.services.store.remove('signups', id);
  expect((await home()).nights[0]?.signedUp).toBeNull();
});

it('saves links in order and says what changed', async () => {
  const save = async (links: unknown) => {
    const { version } = await ok<SettingsView>('GET', 'settings');
    return call('PATCH', 'settings', { version, links });
  };
  await save([LOGS, NEWS]);
  expect((await home()).links).toEqual([LOGS, NEWS]);
  expect(await newest()).toBe('added the link Logs; added the link News');
  await save([NEWS, LOGS]);
  expect((await home()).links).toEqual([NEWS, LOGS]);
  expect(await newest()).toBe('changed the order of the links');
  await save([{ ...NEWS, url: 'https://example.com/new' }]);
  expect(await newest()).toBe('changed the link News; removed the link Logs');

  for (const url of ['javascript:alert(1)', 'http://example.com', 'https://', 'example.com']) {
    expect(await save([{ name: 'Bad', url }])).toMatchObject({ status: 400 });
  }
  expect(await save(Array(13).fill(LOGS))).toMatchObject({ status: 400 });
  expect((await home()).links).toHaveLength(1);
});

it('keeps links when other settings are saved, and refuses an outdated version', async () => {
  const { version } = await ok<SettingsView>('GET', 'settings');
  const saved = await ok<SettingsView>('PATCH', 'settings', { version, links: [LOGS] });
  await ok('PATCH', 'settings', { version: saved.version, importantItems: ['Helm'] });
  expect((await home()).links).toEqual([LOGS]);
  expect(await call('PATCH', 'settings', { version, links: [] })).toMatchObject({ status: 409 });
});

it('saves trophies, for officers only', async () => {
  const rank = { ...RUN, title: 'Rank', result: 'World 43', detail: 'Realm 4', month: '2024-06' };
  const saved = await ok<TrophiesView>('PUT', 'trophies', { version: null, trophies: [RUN, rank] });
  expect((await home()).trophies).toEqual([RUN, rank]);
  expect(await newest()).toBe('added the trophy Example run; added the trophy Rank');

  const save = (trophies: unknown, version: string | null = saved.version) =>
    call('PUT', 'trophies', { version, trophies });
  expect(await save([], null)).toMatchObject({ status: 409 });
  for (const wrong of [
    { game: 'retail' },
    { title: ' ' },
    { result: '' },
    { month: '2024-13' },
    { url: 'javascript:alert(1)' },
  ]) {
    expect(await save([{ ...RUN, ...wrong }])).toMatchObject({ status: 400 });
  }
  expect(
    await call('PUT', 'trophies', { version: saved.version, trophies: [] }, null),
  ).toMatchObject({
    status: 401,
  });
  expect((await home()).trophies).toHaveLength(2);
});
