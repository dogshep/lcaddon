import type { AttendanceView, NightView } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import { csv, EVENT, KEY, type World, world } from './samples.ts';

let w: World;
let id: string;
const REASON = 'at a wedding';

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
const excuse = (person: string, excused = true, reason?: string, night = id) =>
  call('PUT', `nights/${night}/excuses`, { person, excused, reason });
const night = async (): Promise<NightView> => (await call('GET', `nights/${id}`)).body;
const personId = async (name: string) =>
  (await night()).signups.find((p) => p.name === name)?.id ?? '';
const finish = async () => {
  const { nightVersion } = await night();
  const locked = await call('PATCH', `nights/${id}`, { version: nightVersion, status: 'locked' });
  await call('POST', `nights/${id}/finish`, { version: locked.body.nightVersion, raided: {} });
};
const resultOf = async (person: string) => {
  const view: AttendanceView = (await call('GET', 'attendance')).body;
  return view.players.find((p) => p.id === person)?.nights[id];
};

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

it('excuses with or without a reason, and takes it back, keeping reasons out of the log', async () => {
  const aldo = await personId('Aldo');
  expect((await excuse(aldo, true, REASON)).body.officer.excuses).toEqual({
    [aldo]: { reason: REASON },
  });
  await excuse(await personId('Bree'));
  await finish();
  expect(await resultOf(aldo)).toEqual({
    result: 'excused',
    why: `Excused: ${REASON}`,
    excuse: aldo,
  });
  await excuse(aldo, false);
  expect((await resultOf(aldo))?.result).not.toBe('excused');

  const log = JSON.stringify((await call('GET', 'activity')).body);
  expect(log).toContain('excused Aldo');
  expect(log).toContain('took back the excuse for Aldo');
  expect(log).not.toContain(REASON);
});

it('refuses strangers, long reasons and nights that do not count', async () => {
  expect((await excuse('nobody')).status).toBe(404);
  const aldo = await personId('Aldo');
  expect((await excuse(aldo, true, 'x'.repeat(201))).status).toBe(400);
  const raids = [{ typeId: 'onyxias-lair', name: 'Onyxia' }];
  const other = (await call('POST', 'nights', { eventLink: EVENT, raids })).body.id;
  expect((await excuse(aldo, true, REASON, other)).body.error).toMatch(/20-player/);
});

it('tells nobody without an officer link, and goes with a deleted night', async () => {
  const reviewer = (await call('POST', 'reviewers', { name: 'Rhea' })).body.key;
  const everything = () =>
    Promise.all(
      [null, reviewer].flatMap((key) =>
        [
          ['GET', 'home'],
          ['GET', `nights/${id}`],
          ['GET', 'nights'],
          ['GET', 'loot'],
          ['GET', 'consumes'],
          ['GET', 'attendance'],
        ].map(([method = '', path = '']) => call(method, path, undefined, key)),
      ),
    );
  const aldo = await personId('Aldo');
  await finish();
  const before = await everything();
  await excuse(aldo, true, REASON);
  const after = await everything();
  expect(after).toEqual(before);
  expect(JSON.stringify(after)).not.toContain(REASON);
  for (const key of [null, reviewer]) {
    const body = { person: aldo, excused: false };
    expect((await call('PUT', `nights/${id}/excuses`, body, key)).status).toBe(401);
  }

  await call('DELETE', `nights/${id}`);
  expect(await w.services.store.get('excuses', id)).toBeNull();
});
