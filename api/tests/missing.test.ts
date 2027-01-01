import type { ActivityView, NightView } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import { UserError } from '../src/errors.ts';
import { handle } from '../src/router.ts';
import { csv, discordId, eventJson, type FakeSignup, KEY, type World, world } from './samples.ts';

const PEOPLE: FakeSignup[] = [
  { n: 1, name: 'Aldo' },
  { n: 2, name: 'Bree' },
  { n: 3, name: 'Cato' },
];
const event = (n: number) => `90000000000000000${n}`;

let w: World;
let answers: Record<string, string | number>;

async function call(
  method: string,
  path: string,
  body?: unknown,
  query: Record<string, string> = {},
  key: string | null = KEY,
) {
  const reply = await handle(w.services, { method, path, key, body, query });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

async function ok<T>(...args: Parameters<typeof call>): Promise<T> {
  const reply = await call(...args);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

/** A night on its own Raid-Helper event, a week after the one before. */
async function newNight(n: number, signups: FakeSignup[]): Promise<NightView> {
  const made = JSON.parse(eventJson(signups));
  made.startTime += n * 7 * 24 * 3600;
  answers[event(n)] = JSON.stringify(made);
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    eventLink: event(n),
    raids: [{ typeId: 'hyjal-summit', name: 'Raid 1', sheetLink: `Sheet00${n}` }],
  });
  return ok('GET', `nights/${id}`);
}

async function finish({ night, nightVersion, signups }: NightView) {
  const locked = await ok<NightView>('PATCH', `nights/${night.id}`, {
    version: nightVersion,
    status: 'locked',
  });
  await ok('POST', `nights/${night.id}/finish`, {
    version: locked.nightVersion,
    raided: { [night.raids[0]?.id ?? '']: signups.map((p) => p.id) },
  });
}

const missing = (view: NightView) => view.officer?.missing?.regulars.map((p) => p.name);

beforeEach(() => {
  answers = {};
  w = world();
  w.services.get = async (url) => {
    w.reads.push(url);
    const key = Object.keys(answers).find((x) => url.includes(x));
    const answer = key ? answers[key] : csv([]);
    if (typeof answer === 'number') throw new UserError(answer, 'made-up problem');
    return answer ?? '';
  };
});

/** Two finished weeks with everyone, then a night that only Cato signed up for. */
async function thirdWeek() {
  await finish(await newNight(0, PEOPLE));
  await finish(await newNight(1, PEOPLE));
  const view = await newNight(2, PEOPLE.slice(2));
  w.reads.length = 0;
  return view;
}

it('lists missing regulars for officers only, until the night is finished', async () => {
  const view = await thirdWeek();
  expect(missing(view)).toEqual(['Aldo', 'Bree']);
  const path = `nights/${view.night.id}`;
  const open = await ok('GET', path, undefined, {}, null);
  expect(JSON.stringify(open)).not.toMatch(/missing|Aldo/);
  await finish(view);
  expect((await ok<NightView>('GET', path)).officer?.missing).toBeNull();
});

it('stops listing someone and lists them again', async () => {
  const view = await thirdWeek();
  const path = `nights/${view.night.id}/unlisted`;
  const person = view.officer?.missing?.regulars[0]?.id;
  const off = await ok<NightView>('PUT', path, { person, listed: false });
  expect(missing(off)).toEqual(['Bree']);
  expect(off.officer?.missing?.unlisted.map((p) => p.name)).toEqual(['Aldo']);
  expect(missing(await newNight(3, []))).not.toContain('Aldo');
  const { entries } = await ok<ActivityView>('GET', 'activity');
  expect(entries.map((x) => x.text)).toContain('stopped listing Aldo when their signup is missing');
  expect(missing(await ok('PUT', path, { person, listed: true }))).toEqual(['Aldo', 'Bree']);
  expect((await call('PUT', path, { person, listed: false }, {}, null)).status).toBe(401);
});

it('keeps both when two officers stop listing someone at once', async () => {
  const view = await thirdWeek();
  const path = `nights/${view.night.id}/unlisted`;
  await Promise.all(
    (view.officer?.missing?.regulars ?? []).map(({ id: person }) =>
      ok('PUT', path, { person, listed: false }),
    ),
  );
  expect(missing(await ok('GET', `nights/${view.night.id}`))).toEqual([]);
});

const tags = (view: NightView, people: string[], key: string | null = KEY) =>
  call('GET', `nights/${view.night.id}/tags`, undefined, { people: people.join(',') }, key);

it('finds only the asked people, on the newest signup or sheet they are on', async () => {
  answers.Sheet001 = csv([{ n: 4, name: 'Dora' }]);
  const view = await thirdWeek();
  const [aldo = ''] = view.officer?.missing?.regulars.map((p) => p.id) ?? [];
  const cato = view.signups[0]?.id ?? '';
  const sheet = await w.services.store.get<{ reserves: { playerId: string }[] }>(
    'sheet',
    'Sheet001',
  );
  const dora = sheet?.value.reserves[0]?.playerId ?? '';
  const reply = await tags(view, [aldo, cato, dora, 'm123']);
  expect(reply.body.tags).toEqual({
    [aldo]: discordId(1),
    [cato]: discordId(3),
    [dora]: discordId(4),
  });
  // Tonight's signup, last week's and its sheet. Nothing older was needed.
  expect(w.reads).toHaveLength(3);
  expect(w.reads.join()).not.toContain(event(0));
  expect((await tags(view, [aldo], null)).status).toBe(401);
});

it('goes on without what cannot be read, and gives up on a site that is down', async () => {
  const view = await thirdWeek();
  const people = view.officer?.missing?.regulars.map((p) => p.id) ?? [];
  answers[event(1)] = 404;
  expect(Object.keys((await tags(view, people)).body.tags)).toHaveLength(2);
  answers[event(1)] = 502;
  w.reads.length = 0;
  expect(await tags(view, people)).toMatchObject({ status: 200, body: { tags: {} } });
  expect(w.reads).toHaveLength(1);
});

it('never saves an ID it looked up', async () => {
  const view = await thirdWeek();
  const people = view.officer?.missing?.regulars.map((p) => p.id) ?? [];
  await tags(view, people);
  const kinds = [
    'night',
    'signups',
    'sheet',
    'rosters',
    'unlisted',
    'activity',
    'settings',
  ] as const;
  const saved = JSON.stringify(await Promise.all(kinds.map((k) => w.services.store.list(k))));
  for (const { n } of PEOPLE) expect(saved).not.toContain(discordId(n));
});

it('lists who has no 10-player spot this week, for officers only', async () => {
  answers[event(1)] = eventJson(PEOPLE);
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    eventLink: event(1),
    raids: [{ typeId: 'barrow-deeps', name: 'Group 1' }],
  });
  const view = await ok<NightView>('GET', `nights/${id}`);
  expect(view.officer?.tenMan).toMatchObject({ nights: 1, withRosters: 0 });
  expect(view.officer?.tenMan?.waiting.map((p) => p.name)).toEqual(['Aldo', 'Bree', 'Cato']);
  const open = await ok('GET', `nights/${id}`, undefined, {}, null);
  expect(JSON.stringify(open)).not.toContain('tenMan');
  expect((await newNight(0, PEOPLE)).officer?.tenMan).toBeNull();
});
