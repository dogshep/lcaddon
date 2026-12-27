import type { Job, JobList, NightView } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import { KEY, type World, world } from './samples.ts';

let w: World;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
async function ok<T>(method: string, path: string, body?: unknown): Promise<T> {
  const reply = await call(method, path, body);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

const KICK: Job = {
  id: 'kick',
  boss: 'Test Boss',
  name: 'Kick',
  need: 'interrupt',
  prefer: null,
  count: 2,
  inOrder: true,
  mark: null,
  tip: '',
};

const listOf = async (typeId = 'barrow-deeps') =>
  (await ok<JobList[]>('GET', 'jobs')).find((l) => l.typeId === typeId);
const saveList = async (on: boolean, jobs: Job[] = [KICK]) =>
  ok('PUT', 'jobs/barrow-deeps', { version: (await listOf())?.version, on, jobs });

/** A night with one raid, holding Ana and Bo. Cy signed up but is not in it. */
async function night(startTime = '2027-01-06T01:00:00.000Z') {
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    startTime,
    raids: [{ typeId: 'barrow-deeps', name: 'Tens' }],
  });
  for (const name of ['Ana', 'Bo', 'Cy']) {
    await ok('POST', `nights/${id}/signups`, { name, className: 'Rogue', spec: 'Combat' });
  }
  const view = await ok<NightView>('GET', `nights/${id}`);
  const [ana = '', bo = '', cy = ''] = view.signups.map((s) => s.id);
  const raidId = view.night.raids[0]?.id ?? '';
  await roster(id, raidId, null, [ana, bo]);
  return { id, raidId, ana, bo, cy };
}
const roster = (id: string, raidId: string, version: string | null, people: string[]) =>
  ok<NightView>('PUT', `nights/${id}/rosters`, {
    version,
    rosters: { slots: { [raidId]: people.map((p) => ({ id: p, pinned: false })) }, benched: [] },
  });
const see = (id: string) => ok<NightView>('GET', `nights/${id}`);

beforeEach(() => {
  w = world();
});

it('starts with every list empty and off', async () => {
  const lists = await ok<JobList[]>('GET', 'jobs');
  expect(lists.length).toBeGreaterThan(2);
  expect(lists.every((l) => !l.on && l.jobs.length === 0)).toBe(true);
  expect((await call('GET', 'jobs', undefined, null)).status).toBe(401);
});

it('shows jobs only while the raid uses them', async () => {
  const { id, raidId, ana } = await night();
  expect((await see(id)).officer?.jobLists).toEqual({});
  await saveList(true);
  expect((await see(id)).officer?.jobLists).toEqual({ [raidId]: [KICK] });
  const people = { kick: [ana] };
  await ok('PUT', `nights/${id}/jobs`, { raidId, version: 0, jobs: [KICK], people });
  const raider = await call('GET', `nights/${id}`, undefined, null);
  expect(raider.body.jobs[raidId]).toEqual({
    version: 1,
    jobs: [KICK],
    people: { kick: [ana, null] },
  });
  await saveList(false);
  expect((await see(id)).jobs).toEqual({});
  await saveList(true, []);
  expect((await see(id)).jobs[raidId]?.jobs).toEqual([KICK]);
});

it('stops two officers from overwriting each other', async () => {
  await saveList(true);
  const { id, raidId, ana } = await night();
  const body = { raidId, version: 0, jobs: [KICK], people: { kick: [ana] } };
  await ok('PUT', `nights/${id}/jobs`, body);
  expect((await call('PUT', `nights/${id}/jobs`, body)).status).toBe(409);
  const stale = await call('PUT', 'jobs/barrow-deeps', { version: null, on: false, jobs: [] });
  expect(stale.status).toBe(409);
});

it('only takes people from that raid, once per job, but remembers who left', async () => {
  await saveList(true);
  const { id, raidId, ana, bo, cy } = await night();
  const save = (version: number, kick: (string | null)[]) =>
    call('PUT', `nights/${id}/jobs`, { raidId, version, jobs: [KICK], people: { kick } });
  expect((await save(0, [cy])).status).toBe(409);
  expect((await save(0, [ana, ana])).status).toBe(400);
  expect((await save(0, [ana, bo])).status).toBe(200);
  await roster(id, raidId, (await see(id)).rostersVersion, [bo]);
  expect((await see(id)).jobs[raidId]?.people.kick).toEqual([ana, bo]);
  expect((await save(1, [ana, null])).status).toBe(200);
});

it('works on locked rosters, but not on a finished night', async () => {
  await saveList(true);
  const { id, raidId, ana } = await night();
  const body = { raidId, version: 0, jobs: [KICK], people: { kick: [ana] } };
  const { nightVersion } = await see(id);
  const locked = await ok<NightView>('PATCH', `nights/${id}`, {
    version: nightVersion,
    status: 'locked',
  });
  await ok('PUT', `nights/${id}/jobs`, body);
  await ok('POST', `nights/${id}/finish`, { version: locked.nightVersion, raided: {} });
  expect((await call('PUT', `nights/${id}/jobs`, { ...body, version: 1 })).status).toBe(409);
  expect((await see(id)).jobs[raidId]?.people.kick).toEqual([ana, null]);
});

it('knows who had each job in the same raid last time', async () => {
  await saveList(true);
  const tuesday = await night();
  await ok('PUT', `nights/${tuesday.id}/jobs`, {
    raidId: tuesday.raidId,
    version: 0,
    jobs: [KICK],
    people: { kick: [tuesday.bo, tuesday.ana] },
  });
  const thursday = await night('2027-01-08T01:00:00.000Z');
  expect((await see(thursday.id)).officer?.jobsBefore[thursday.raidId]).toEqual({
    kick: [tuesday.bo, tuesday.ana],
  });
  expect((await see(tuesday.id)).officer?.jobsBefore).toEqual({});
});

it('still shows the rosters when the jobs cannot be read', async () => {
  const { id, raidId } = await night();
  const { store } = w.services;
  const get = store.get.bind(store);
  store.get = (kind, key) => (kind === 'jobs' ? Promise.reject(new Error('down')) : get(kind, key));
  w.services.log = () => {};
  const view = await see(id);
  expect(view.jobsFailed).toBe(true);
  expect(view.rosters.slots[raidId]).toHaveLength(2);
});

it('deletes a night’s jobs with the night, and refuses odd jobs', async () => {
  await saveList(true);
  const { id, raidId, ana } = await night();
  const body = { raidId, version: 0, jobs: [KICK], people: { kick: [ana] } };
  await ok('PUT', `nights/${id}/jobs`, body);
  await ok('DELETE', `nights/${id}`);
  expect(await w.services.store.get('assignments', id)).toBeNull();
  const odd = [
    { ...KICK, count: 99 },
    { ...KICK, need: 'fly' },
    { ...KICK, name: ' ' },
  ];
  for (const job of odd) {
    const list = { version: (await listOf())?.version, on: true, jobs: [job] };
    expect((await call('PUT', 'jobs/barrow-deeps', list)).status).toBe(400);
  }
});
