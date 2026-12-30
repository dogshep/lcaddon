import type { NightView, Vod } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import { csv, EVENT, KEY, type World, world } from './samples.ts';

let w: World;
let id: string;
const LINK = 'https://youtu.be/aB3dE5gH7jK?si=shared';

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
const add = (link: string, person: string | null, name = '') =>
  call('POST', `nights/${id}/vods`, { link, person, name });
const night = async (): Promise<NightView> => (await call('GET', `nights/${id}`)).body;
const vods = async (): Promise<Vod[] | undefined> => (await night()).officer?.vods;

beforeEach(async () => {
  w = world(
    [
      { n: 1, name: 'Aldo' },
      { n: 2, name: 'Bree' },
    ],
    csv([]),
  );
  const raids = [{ typeId: 'hyjal-summit', name: 'Raid 1' }];
  id = (await call('POST', 'nights', { eventLink: EVENT, raids })).body.id;
});

it('adds and removes VODs, and says so in the activity log without the link', async () => {
  const aldo = (await night()).signups.find((p) => p.name === 'Aldo')?.id ?? '';
  expect((await add(LINK, aldo)).body.officer.vods).toEqual([
    { videoId: 'aB3dE5gH7jK', person: aldo, name: 'Aldo', at: w.clock.toISOString() },
  ]);
  expect((await add('youtu.be/-_-_-_-_-_-', null, ' Pug ')).status).toBe(200);
  expect((await vods())?.map((v) => v.name)).toEqual(['Aldo', 'Pug']);

  expect((await call('DELETE', `nights/${id}/vods/-_-_-_-_-_-`)).status).toBe(200);
  expect((await vods())?.map((v) => v.name)).toEqual(['Aldo']);
  expect((await call('DELETE', `nights/${id}/vods/-_-_-_-_-_-`)).status).toBe(404);

  const log = JSON.stringify((await call('GET', 'activity')).body);
  expect(log).toContain('added a VOD of Pug');
  expect(log).toContain('removed a VOD of Pug');
  expect(log).not.toMatch(/youtu|aB3dE5gH7jK/);
});

it('refuses other links, a missing name, strangers and the same video twice', async () => {
  expect((await add('https://www.twitch.tv/videos/1', null, 'Pug')).body.error).toMatch(/YouTube/);
  expect((await add(LINK, null, ' ')).body.error).toMatch(/whose/);
  expect((await add(LINK, 'nobody')).status).toBe(404);
  expect(await vods()).toEqual([]);
  await add(LINK, null, 'Pug');
  expect((await add('https://www.youtube.com/live/aB3dE5gH7jK', null, 'Bo')).body.error).toMatch(
    /already listed under Pug/,
  );
  expect(await vods()).toHaveLength(1);
});

it('keeps both when two officers add one at once', async () => {
  const replies = await Promise.all([
    add(LINK, null, 'Pug'),
    add('https://youtu.be/bB3dE5gH7jK', null, 'Bo'),
  ]);
  expect(replies.map((r) => r.status)).toEqual([200, 200]);
  expect(await vods()).toHaveLength(2);
});

it('gives nothing away without an officer link', async () => {
  const everything = () =>
    Promise.all(
      [
        ['GET', 'home'],
        ['GET', `nights/${id}`],
        ['POST', `nights/${id}/refresh`],
        ['GET', 'loot'],
        ['GET', 'consumes'],
      ].map(([method = '', path = '']) => call(method, path, undefined, null)),
    );
  const before = await everything();
  await add(LINK, null, 'Pug');
  expect(await everything()).toEqual(before);
  const body = { link: LINK, person: null, name: 'Pug' };
  expect((await call('POST', `nights/${id}/vods`, body, null)).status).toBe(401);
  expect((await call('DELETE', `nights/${id}/vods/aB3dE5gH7jK`, undefined, null)).status).toBe(401);
  expect(await vods()).toHaveLength(1);
});

it('works on a finished night, goes with a deleted one, and is not for loot-only records', async () => {
  const { nightVersion } = await night();
  const locked = await call('PATCH', `nights/${id}`, { version: nightVersion, status: 'locked' });
  await call('POST', `nights/${id}/finish`, { version: locked.body.nightVersion, raided: {} });
  expect((await night()).night.status).toBe('finished');
  expect((await add(LINK, null, 'Pug')).status).toBe(200);
  await call('DELETE', `nights/${id}`);
  expect(await w.services.store.get('vods', id)).toBeNull();

  id = (await call('POST', 'loot', { typeId: 'onyxias-lair', date: '2027-01-04' })).body.id;
  expect((await add(LINK, null, 'Pug')).status).toBe(409);
});
