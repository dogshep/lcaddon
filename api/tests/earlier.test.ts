import type { EarlierRosters, NightView } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import { EVENT, eventJson, type FakeSignup, KEY, type World, world } from './samples.ts';

const LAST_TUESDAY = '2026-12-30T01:00:00.000Z';
const LAST_THURSDAY = '2027-01-01T01:00:00.000Z';
const SUNDAY = '2027-01-04T01:00:00.000Z';
const TUESDAY = '2027-01-06T01:00:00.000Z';
const THURSDAY = '2027-01-08T01:00:00.000Z';

const ALDO = { n: 1, name: 'Aldo', spec: 'Protection' };
const BREE = { n: 2, name: 'Bree', spec: 'Holy1' };

let w: World;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
const see = async (id: string, key: string | null = KEY) =>
  (await call('GET', `nights/${id}`, undefined, key)).body as NightView;
const earlier = async (id: string) =>
  (await call('GET', `nights/${id}/earlier`)).body as EarlierRosters[];
const dates = async (id: string) => (await earlier(id)).map((n) => n.startTime);

async function night(
  startTime: string,
  { people = [ALDO], typeId = 'hyjal-summit' }: { people?: FakeSignup[]; typeId?: string } = {},
) {
  w.event = eventJson(people);
  const made = await call('POST', 'nights', {
    title: 'Test night',
    eventLink: EVENT,
    startTime,
    raids: [{ typeId, name: 'Raid 1' }],
  });
  expect(made.status).toBe(200);
  return made.body.id as string;
}

/** Plans a night and saves everyone who signed up in its raid. */
async function saved(startTime: string, options: Parameters<typeof night>[1] = {}) {
  const id = await night(startTime, options);
  const view = await see(id);
  const slots = view.signups.map((p) => ({ id: p.id, pinned: false }));
  const { status } = await call('PUT', `nights/${id}/rosters`, {
    version: view.rostersVersion,
    rosters: { slots: { [view.night.raids[0]?.id ?? '']: slots }, benched: [] },
  });
  expect(status).toBe(200);
  return id;
}

beforeEach(() => {
  w = world();
});

it('shows a Tuesday the Tuesday and Thursday before it, oldest first', async () => {
  await saved('2026-12-23T01:00:00.000Z');
  await saved(LAST_THURSDAY, { people: [ALDO, BREE] });
  const first = await saved(LAST_TUESDAY);
  await saved(THURSDAY);
  const tuesday = await night(TUESDAY);
  expect((await see(tuesday)).officer?.hasEarlier).toBe(true);
  const found = await earlier(tuesday);
  expect(found.map((n) => n.startTime)).toEqual([LAST_TUESDAY, LAST_THURSDAY]);
  expect(found[0]).toMatchObject({ id: first, title: 'Test night' });
  expect(found[0]?.words).toBe('Raid 1, 8:00 PM Eastern, 1 of 20. Group 1: Aldo');
  expect(found[1]?.people.map((p) => p.name)).toEqual(['Aldo', 'Bree']);
  const png = Buffer.from(found[0]?.png ?? '', 'base64');
  expect(png.subarray(1, 4).toString()).toBe('PNG');
});

it('shows a Thursday the Tuesday of the same week', async () => {
  await saved(LAST_TUESDAY);
  await saved(LAST_THURSDAY);
  await saved(TUESDAY);
  expect(await dates(await night(THURSDAY))).toEqual([LAST_THURSDAY, TUESDAY]);
});

it('skips other raid sizes and nights without saved rosters', async () => {
  await saved(LAST_TUESDAY);
  await night(LAST_THURSDAY);
  const small = await saved(SUNDAY, { typeId: 'barrow-deeps' });
  expect(await dates(await night(TUESDAY))).toEqual([LAST_TUESDAY]);
  expect((await see(small)).officer?.hasEarlier).toBe(false);
  expect(await earlier(small)).toEqual([]);
});

it('is only for officers and stops when a night is finished', async () => {
  await saved(LAST_TUESDAY);
  const id = await saved(TUESDAY);
  expect((await call('GET', `nights/${id}/earlier`, undefined, null)).status).toBe(401);
  expect((await see(id, null)).officer).toBeNull();
  const locked = await call('PATCH', `nights/${id}`, {
    version: (await see(id)).nightVersion,
    status: 'locked',
  });
  const { nightVersion } = locked.body as NightView;
  expect((locked.body as NightView).officer?.hasEarlier).toBe(true);
  await call('POST', `nights/${id}/finish`, { version: nightVersion, raided: {} });
  expect((await see(id)).officer?.hasEarlier).toBe(false);
});

it('still sends the rest when one picture fails', async () => {
  await saved(LAST_TUESDAY, { people: [ALDO] });
  await saved(LAST_THURSDAY, { people: [BREE] });
  const id = await night(TUESDAY);
  const problems: unknown[] = [];
  w.services.log = (error) => problems.push(error);
  let failed = false;
  w.services.icons = async () => {
    if (failed) return null;
    failed = true;
    throw new Error('made-up');
  };
  const found = await earlier(id);
  expect(found.filter((n) => n.png === null)).toHaveLength(1);
  expect(found.map((n) => n.people[0]?.name)).toEqual(['Aldo', 'Bree']);
  expect(problems).toHaveLength(1);
});
