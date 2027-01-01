import type { ActivityView, LootView, NightSummary, NightView, OfficersView } from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ALL, handle } from '../src/router.ts';
import { csv, EVENT, KEY, type World, world } from './samples.ts';

let w: World;

async function call(method: string, path: string, key: string | null = KEY, body: unknown = {}) {
  // Two requests never arrive at quite the same time.
  w.clock = new Date(w.clock.getTime() + 1);
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

async function ok<T>(...args: Parameters<typeof call>): Promise<T> {
  const reply = await call(...args);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

const reviewer = async (name = 'Rhea') =>
  (await ok<{ key: string }>('POST', 'reviewers', KEY, { name })).key;
const officer = async (name: string) =>
  (await ok<{ key: string }>('POST', 'officers', KEY, { name })).key;
const list = () => ok<OfficersView>('GET', 'officers');
const said = async () =>
  (await ok<ActivityView>('GET', 'activity')).entries.map((e) => `${e.who.name} ${e.text}`);
const night = async () =>
  (
    await ok<{ id: string }>('POST', 'nights', KEY, {
      eventLink: EVENT,
      raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
    })
  ).id;

beforeEach(() => {
  w = world([{ n: 1, name: 'Aldo', spec: 'Protection' }], csv([{ n: 2, name: 'Pugsy' }]));
});

describe('reviewer links', () => {
  it('are added, replaced and removed, and the log says so', async () => {
    const first = await reviewer();
    const [rhea] = (await list()).reviewers;
    expect(rhea).toMatchObject({ name: 'Rhea', lastUsed: null });
    expect((await list()).officers).toEqual([]);
    expect((await call('GET', 'nights', first)).status).toBe(200);

    const second = (await ok<{ key: string }>('POST', `reviewers/${rhea?.id}/replace`)).key;
    expect((await call('GET', 'nights', first)).status).toBe(401);
    expect((await call('GET', 'nights', second)).status).toBe(200);

    await ok('DELETE', `reviewers/${rhea?.id}`);
    expect((await call('GET', 'nights', second)).status).toBe(401);
    expect(await said()).toEqual(
      expect.arrayContaining([
        'Shared link made a reviewer link for Rhea',
        'Shared link replaced the reviewer link of Rhea',
        'Shared link removed the reviewer Rhea',
      ]),
    );
  });

  it('do not count as officers, and share no name with one', async () => {
    await reviewer();
    const dana = await officer('Dana');
    expect((await call('POST', 'officers', KEY, { name: 'rhea' })).status).toBe(400);
    expect((await call('POST', 'reviewers', KEY, { name: 'Dana' })).status).toBe(400);
    const [only] = (await list()).officers;
    expect((await call('DELETE', `officers/${only?.id}`, dana)).body.error).toMatch(/only officer/);
  });

  it('are kept off the officer list, where older code would take them for officers', async () => {
    await reviewer();
    expect(await w.services.store.get('officers', 'guild')).toBeNull();
  });

  it('are refused by every call that is not for them', async () => {
    const key = await reviewer();
    const theirs = ALL.filter((r) => !r.open);
    const allowed: string[] = [];
    for (const route of theirs) {
      const path = route.path.source
        .slice(1, -1)
        .replaceAll('\\/', '/')
        .replaceAll('([A-Za-z0-9_-]{1,64})', 'x');
      const { status } = await call(route.method, path, key);
      if (status !== 401) allowed.push(`${route.method} ${path}`);
    }
    // A new entry here lets reviewers see or do more.
    expect(allowed).toEqual(['GET nights']);
    expect((await call('POST', 'schedule/run', key)).status).toBe(401);
  });

  it('show a night as anyone sees it, plus who raided and the VODs', async () => {
    const id = await night();
    const person = (await ok<NightView>('GET', `nights/${id}`)).signups[0]?.id ?? '';
    await ok('PUT', `nights/${id}/notes/${person}`, KEY, { text: 'Brings flasks' });
    await ok('PUT', 'anchors', KEY, { person, anchor: true });
    await ok('POST', `nights/${id}/vods`, KEY, {
      link: 'https://youtu.be/aB3dE5gH7jK',
      person,
      name: '',
    });
    const { version } = (await w.services.store.get('night', id)) ?? { version: '' };
    await ok('PATCH', `nights/${id}`, KEY, { version, status: 'locked' });
    const locked = (await w.services.store.get('night', id))?.version;
    await ok('POST', `nights/${id}/finish`, KEY, {
      version: locked,
      raided: { [(await ok<NightView>('GET', `nights/${id}`)).night.raids[0]?.id ?? '']: [person] },
    });

    const key = await reviewer();
    const seen = await ok<NightView>('GET', `nights/${id}`, key);
    const publicly = await ok<NightView>('GET', `nights/${id}`, null);
    const { reviewer: extra, filledIn, night: theirs, ...rest } = seen;
    const { night: anyones, ...others } = publicly;
    const { raided, ...shown } = theirs;
    expect(rest).toEqual(others);
    expect(shown).toEqual(anyones);
    expect(Object.values(raided ?? {})).toEqual([[person]]);
    expect(filledIn).toEqual([]);
    expect(extra?.vods.map((v) => v.name)).toEqual(['Aldo']);
    expect(JSON.stringify(seen)).not.toContain('flasks');
    expect(await ok('POST', `nights/${id}/refresh`, key)).toMatchObject({ reviewer: extra });
  });

  it('list raid nights without loot-only records, and link loot to its night', async () => {
    const id = await night();
    await ok('POST', 'loot', KEY, { typeId: 'onyxias-lair', date: '2027-01-04' });
    const award = {
      itemId: 101,
      item: 'Made-up Blade',
      character: 'Aldotank',
      personId: null,
      sourceId: null,
    };
    await ok('PUT', `nights/${id}/loot`, KEY, {
      version: null,
      awards: [{ ...award, raidId: null, at: '2027-01-05', offspec: false, source: 'gargul' }],
    });
    const key = await reviewer();
    expect((await ok<NightSummary[]>('GET', 'nights', key)).map((n) => n.id)).toEqual([id]);
    expect((await ok<LootView>('GET', 'loot', key)).awards[0]?.night.id).toBe(id);
    expect((await ok<LootView>('GET', 'loot', null)).awards[0]?.night.id).toBeNull();
  });
});

describe('the use of a link', () => {
  const uses = async () => (await said()).filter((x) => x.endsWith('used their link')).sort();

  it('is logged once a day for each link', async () => {
    const dana = await officer('Dana');
    const rhea = await reviewer();
    for (const key of [dana, dana, rhea, rhea, KEY]) await call('GET', 'nights', key);
    expect(await uses()).toEqual([
      'Dana used their link',
      'Rhea used their link',
      'Shared link used their link',
    ]);
    w.clock = new Date(w.clock.getTime() + 24 * 60 * 60 * 1000);
    await call('GET', 'nights', rhea);
    expect((await uses()).filter((x) => x.startsWith('Rhea'))).toHaveLength(2);
  });

  it('is not logged for a key that is nobody’s', async () => {
    await call('GET', 'nights', 'wrong');
    expect(await uses()).toEqual(['Shared link used their link']);
  });

  it('lets people in when it cannot be noted', async () => {
    const rhea = await reviewer();
    const { put } = w.services.store;
    w.services.store.put = async () => {
      throw new Error('storage is down');
    };
    expect((await call('GET', 'nights', rhea)).status).toBe(200);
    w.services.store.put = put;
  });
});
