import type { ActivityView, NightView, OfficersView, SettingsView } from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { hash } from '../src/auth/officer.ts';
import { handle } from '../src/router.ts';
import { csv, discordId, EVENT, KEY, type World, world } from './samples.ts';

let w: World;

async function call(
  method: string,
  path: string,
  key: string | null = KEY,
  body?: unknown,
  query?: Record<string, string>,
) {
  // Two requests never arrive at quite the same time.
  w.clock = new Date(w.clock.getTime() + 1);
  const reply = await handle(w.services, { method, path, key, body, query });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

async function ok<T>(...args: Parameters<typeof call>): Promise<T> {
  const reply = await call(...args);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

const join = async (name: string, key = KEY) =>
  (await ok<{ key: string }>('POST', 'officers', key, { name })).key;
const works = async (key: string) => (await call('GET', 'nights', key)).status === 200;
const officers = (key = KEY) => ok<OfficersView>('GET', 'officers', key);
const idOf = async (name: string, key = KEY) =>
  (await officers(key)).officers.find((x) => x.name === name)?.id ?? '';
const activity = (query?: Record<string, string>, key = KEY) =>
  ok<ActivityView>('GET', 'activity', key, undefined, query);
/** Without the entries for using a link, which reviewers.test.ts covers. */
const said = async (query?: Record<string, string>, key = KEY) =>
  (await activity(query, key)).entries
    .filter((e) => e.text !== 'used their link')
    .map((e) => `${e.who.name} ${e.text}`);

beforeEach(() => {
  w = world(
    [
      { n: 1, name: 'Aldo', spec: 'Protection' },
      { n: 2, name: 'Bree', spec: 'Holy1' },
      { n: 3, name: 'Cato', spec: 'Fire' },
    ],
    csv([{ n: 1, name: 'Aldotank' }, { name: 'Pugsy' }]),
  );
});

describe('officer links', () => {
  it('work beside the shared link, which stays on by itself', async () => {
    const dana = await join('Dana');
    expect(await works(dana)).toBe(true);
    expect(await works(KEY)).toBe(true);
    expect(await officers(dana)).toMatchObject({
      you: await idOf('Dana'),
      officers: [{ name: 'Dana', lastUsed: '2027-01-05' }],
      sharedLink: true,
    });
    expect((await officers()).you).toBe('shared');
  });

  it('still accept a shared link that was replaced before', async () => {
    const { version, value } = (await w.services.store.get<object>('settings', 'guild')) ?? {
      version: null,
      value: { salt: 'x', importantItems: [], pairs: [], targets: {} },
    };
    const saved = { ...value, officerHash: hash('replaced') };
    await w.services.store.put('settings', 'guild', saved, version);
    expect(await works('replaced')).toBe(true);
    expect(await works(KEY)).toBe(false);
    // Turning it off must not bring back the even older key from Azure.
    const dana = await join('Dana', 'replaced');
    await ok('POST', 'officers/shared-off', dana);
    expect(await works('replaced')).toBe(false);
    expect(await works(KEY)).toBe(false);
  });

  it('can be replaced and removed one at a time', async () => {
    const dana = await join('Dana');
    const eli = await join('Eli', dana);
    const { key } = await ok<{ key: string }>(
      'POST',
      `officers/${await idOf('Eli')}/replace`,
      dana,
    );
    expect([await works(eli), await works(key), await works(dana)]).toEqual([false, true, true]);
    await ok('DELETE', `officers/${await idOf('Eli')}`, dana);
    expect([await works(key), await works(dana)]).toEqual([false, true]);
    expect(await call('DELETE', `officers/${await idOf('Dana')}`, dana)).toMatchObject({
      status: 400,
      body: { error: 'This is the only officer. Add another one first' },
    });
  });

  it('need different names that nobody can mistake', async () => {
    await join('Dana');
    for (const name of ['dana', ' DANA ', 'Shared link', 'weekly schedule', '  ']) {
      expect([name, (await call('POST', 'officers', KEY, { name })).status]).toEqual([name, 400]);
    }
  });

  it('are needed for every officer and activity call', async () => {
    const id = await join('Dana').then(() => idOf('Dana'));
    for (const [method, path] of [
      ['GET', 'officers'],
      ['POST', 'officers'],
      ['POST', 'officers/shared-off'],
      ['POST', `officers/${id}/replace`],
      ['DELETE', `officers/${id}`],
      ['GET', 'activity'],
    ] as const) {
      expect([path, (await call(method, path, null, {})).status]).toEqual([path, 401]);
      expect([path, (await call(method, path, 'wrong', {})).status]).toEqual([path, 401]);
    }
  });

  it('are never stored or listed in a usable form', async () => {
    const dana = await join('Dana');
    await ok('POST', `officers/${await idOf('Dana')}/replace`, KEY);
    const stored = JSON.stringify([
      await w.services.store.list('officers'),
      await w.services.store.list('activity'),
    ]);
    expect(stored).not.toContain(dana);
    expect(JSON.stringify([await officers(), await activity()])).not.toMatch(/hash/i);
  });
});

describe('turning off the shared link', () => {
  it('waits until you have your own link, then ends only the shared one', async () => {
    expect((await call('POST', 'officers/shared-off')).status).toBe(400);
    const dana = await join('Dana');
    await ok('POST', 'officers/shared-off', dana);
    expect([await works(KEY), await works(dana)]).toEqual([false, true]);
    expect((await officers(dana)).sharedLink).toBe(false);
  });

  it('leaves a way back in through a new key in Azure', async () => {
    await ok('POST', 'officers/shared-off', await join('Dana'));
    w.services.firstOfficerKey = 'new-key';
    expect([await works('new-key'), await works(KEY)]).toEqual([true, false]);
    const shep = await join('Shep', 'new-key');
    await ok('POST', 'officers/shared-off', shep);
    expect([await works('new-key'), await works(shep)]).toEqual([false, true]);
  });
});

describe('the activity log', () => {
  const HYJAL = { typeId: 'hyjal-summit', sheetLink: 'https://softres.it/raid/Ab12Cd34' };
  const newNight = async (key: string) =>
    (
      await ok<{ id: string }>('POST', 'nights', key, {
        eventLink: EVENT,
        raids: [
          { ...HYJAL, name: 'Raid 1' },
          { ...HYJAL, name: 'Raid 2' },
        ],
      })
    ).id;

  async function saveRosters(key: string, id: string, names: string[][]) {
    const view = await ok<NightView>('GET', `nights/${id}`, key);
    const slots = Object.fromEntries(
      view.night.raids.map((r, i) => [
        r.id,
        (names[i] ?? []).map((name) => ({
          id: view.signups.find((x) => x.name === name)?.id,
          pinned: false,
        })),
      ]),
    );
    return ok<NightView>('PUT', `nights/${id}/rosters`, key, {
      version: view.rostersVersion,
      rosters: { slots, benched: [] },
    });
  }

  it('names who made every kind of change', async () => {
    const dana = await join('Dana');
    const id = await newNight(dana);
    await saveRosters(dana, id, [['Aldo', 'Cato'], ['Bree']]);
    const view = await saveRosters(KEY, id, [['Aldo'], ['Bree', 'Cato']]);
    const [aldo, bree] = view.signups;
    await ok('POST', `nights/${id}/signups`, dana, {
      name: 'Walkin',
      className: 'Mage',
      spec: 'Fire',
    });
    await ok('PATCH', `nights/${id}/signups/${bree?.id}`, dana, { alt: true });
    await ok('PUT', 'matches', dana, { person: aldo?.id, character: 'Pugsy' });
    await ok('POST', 'sheets/Ab12Cd34/paste', dana, { csv: w.sheet });
    const { version } = await ok<SettingsView>('GET', 'settings', dana);
    await ok('PATCH', 'settings', dana, {
      version,
      importantItems: ['Blade'],
      pairs: [{ a: aldo?.id, b: bree?.id, kind: 'together' }],
    });
    const { night, nightVersion } = view;
    const locked = await ok<NightView>('PATCH', `nights/${id}`, dana, {
      version: nightVersion,
      title: 'Big night',
      status: 'locked',
    });
    await ok('POST', `nights/${id}/finish`, dana, {
      version: locked.nightVersion,
      raided: { [night.raids[0]?.id ?? '']: [aldo?.id], [night.raids[1]?.id ?? '']: [bree?.id] },
    });
    await ok('DELETE', `nights/${id}`, dana);
    expect(await said()).toEqual([
      'Dana deleted this night',
      'Dana finished the night; marked as not raiding: Cato',
      'Dana renamed the night from Test Hyjal; locked the rosters',
      'Dana changed the loot to spread first; asked to keep Aldo and Bree together',
      'Dana pasted a softres.it export with 2 reserves',
      'Dana matched Aldo to the character Pugsy',
      'Dana marked Bree as an alt',
      'Dana added Walkin by hand as Fire Mage',
      'Shared link moved Cato from Raid 1 to Raid 2',
      'Dana saved the first rosters, with 2 in Raid 1, 1 in Raid 2',
      'Dana planned this night',
      'Shared link made an officer link for Dana',
    ]);
    const everything = JSON.stringify(await activity());
    for (const n of [1, 2, 3]) expect(everything).not.toContain(discordId(n));
    expect(everything).not.toContain('secret_user');
  });

  it('can show one person or one night, and keeps removed officers', async () => {
    const dana = await join('Dana');
    const eli = await join('Eli');
    const eliId = await idOf('Eli');
    const id = await newNight(dana);
    await newNight(eli);
    await ok('DELETE', `officers/${eliId}`, dana);
    expect(await said({ officer: eliId })).toEqual(['Eli planned this night']);
    expect((await activity({ night: id })).entries).toMatchObject([
      { who: { name: 'Dana' }, night: { id, title: 'Test Hyjal' } },
    ]);
  });

  it('leaves out refused changes and saves that change nothing', async () => {
    const id = await newNight(KEY);
    const view = await ok<NightView>('GET', `nights/${id}`);
    const before = (await activity()).entries.length;
    await call('PATCH', `nights/${id}`, KEY, { version: 'old', title: 'Late' });
    await call('POST', 'officers', null, { name: 'Mallory' });
    await ok('PATCH', `nights/${id}`, KEY, { version: view.nightVersion, title: 'Test Hyjal' });
    expect((await activity()).entries).toHaveLength(before);
  });

  it('comes in pages, newest first', async () => {
    for (let i = 0; i < 60; i++) {
      w.clock = new Date(w.clock.getTime() + 1000);
      await ok('POST', 'sheets/Ab12Cd34/paste', KEY, { csv: w.sheet });
    }
    const first = await activity();
    expect(first.entries).toHaveLength(50);
    const rest = await activity({ after: first.after ?? '' });
    expect(rest).toMatchObject({ after: null });
    const times = [...first.entries, ...rest.entries].map((e) => e.at);
    // The 60 changes and the first use of the link.
    expect(new Set(times).size).toBe(61);
    expect(times).toEqual([...times].sort().reverse());
  });

  it('forgets entries after 12 months', async () => {
    await join('Dana');
    w.clock = new Date('2027-12-30T12:00:00Z');
    await join('Eli');
    expect(await said()).toHaveLength(2);
    w.clock = new Date('2028-01-06T12:00:00Z');
    expect(await said()).toEqual(['Shared link made an officer link for Eli']);
  });

  it('never blocks a change when an entry cannot be saved', async () => {
    const problems: unknown[] = [];
    w.services.log = (error) => problems.push(error);
    const { store } = w.services;
    const put = store.put.bind(store);
    store.put = (kind, ...rest) =>
      kind === 'activity' ? Promise.reject(new Error('full')) : put(kind, ...rest);
    expect(await works(await join('Dana'))).toBe(true);
    // The change, and the use of each of the two links.
    expect(problems).toHaveLength(3);
  });
});
