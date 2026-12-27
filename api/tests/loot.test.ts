import type { ActivityView, Award, LootView, NewAward, NightView, Rosters } from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { listChanges, tabNumber } from '../src/google-sheet.ts';
import { handle } from '../src/router.ts';
import { csv, EVENT, KEY, type World, world } from './samples.ts';

let w: World;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  w.clock = new Date(w.clock.getTime() + 1);
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
async function ok<T>(method: string, path: string, body?: unknown): Promise<T> {
  const reply = await call(method, path, body);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

const sheetLink = 'https://softres.it/raid/Ab12Cd34';
/** A night with Aldo in Raid 1 and Bree in Raid 2. */
async function newNight(typeIds = ['hyjal-summit', 'hyjal-summit']) {
  const raids = typeIds.map((typeId, i) => ({ typeId, name: `Raid ${i + 1}`, sheetLink }));
  const { id } = await ok<{ id: string }>('POST', 'nights', { eventLink: EVENT, raids });
  const { night, signups } = await see(id);
  const [aldo, bree] = signups;
  const at = (person?: { id: string }) => [{ id: person?.id ?? '', pinned: false }];
  const slots = { [night.raids[0]?.id ?? '']: at(aldo), [night.raids[1]?.id ?? '']: at(bree) };
  const rosters: Rosters = { slots, benched: [] };
  return ok<NightView>('PUT', `nights/${id}/rosters`, { version: null, rosters });
}
const see = (id: string) => ok<NightView>('GET', `nights/${id}`);
const save = (view: NightView, awards: Partial<Award>[]) =>
  call('PUT', `nights/${view.night.id}/loot`, { version: view.loot?.version ?? null, awards });
async function saved(view: NightView, awards: Partial<Award>[]): Promise<NightView> {
  const reply = await save(view, awards);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body;
}
const newest = async () => (await ok<ActivityView>('GET', 'activity')).entries.map((e) => e.text);

const award = (more: Partial<NewAward> = {}): NewAward => ({
  itemId: 101,
  item: '',
  character: 'Aldo Tankard',
  personId: null,
  raidId: null,
  at: '2027-01-05',
  offspec: false,
  source: 'gargul',
  sourceId: null,
  ...more,
});

let view: NightView;
let aldo: string;
let bree: string;
let raids: string[];

beforeEach(async () => {
  w = world(
    [
      { n: 1, name: 'Aldo', spec: 'Protection' },
      { n: 2, name: 'Bree', spec: 'Holy1' },
    ],
    csv([{ n: 1, name: 'Aldo' }]),
  );
  view = await newNight();
  [aldo = '', bree = ''] = view.signups.map((p) => p.id);
  raids = view.night.raids.map((r) => r.id);
});

describe('saving loot', () => {
  it('works out the name and whether it was reserved, and shows it to everyone', async () => {
    expect(view.loot).toBeNull();
    await saved(view, [
      award({ personId: aldo, raidId: raids[0] }),
      award({ personId: bree, character: 'Bree', raidId: raids[1] }),
      award({ itemId: 278992, item: 'something else', character: '' }),
    ]);
    const { body } = await call('GET', `nights/${view.night.id}`, undefined, null);
    expect(body.loot.awards).toMatchObject([
      { item: 'Test Blade', reserved: true, character: 'Aldo Tankard' },
      { item: 'Test Blade', reserved: false },
      { item: 'Barrow Bastion', reserved: false, character: '' },
    ]);
  });

  it('is for officers, and one at a time', async () => {
    const path = `nights/${view.night.id}/loot`;
    const body = { version: null, awards: [] };
    expect((await call('PUT', path, body, null)).status).toBe(401);
    const first = await saved(view, [award()]);
    expect((await save(view, [])).status).toBe(409);
    expect((await see(view.night.id)).loot).toEqual(first.loot);
  });

  it('refuses a raid the winner was not in, and people nobody knows', async () => {
    const wrong = await save(view, [award({ personId: aldo, raidId: raids[1] })]);
    expect(wrong).toMatchObject({ status: 400, body: { error: /not in that raid/ } });
    expect((await save(view, [award({ raidId: 'elsewhere' })])).status).toBe(400);
    expect((await save(view, [award({ personId: 'nobody' })])).status).toBe(400);
    expect((await save(view, [award({ character: 'a;b' })])).status).toBe(400);
    expect((await save(view, Array(301).fill(award()))).status).toBe(400);
    // Pugs are on no roster, so any of the night's raids may be right.
    await saved(view, [award({ character: 'Pugsy', raidId: raids[1] })]);
  });

  it('logs what changed, and keeps the ids of what did not', async () => {
    const one = await saved(view, [
      award({ personId: aldo, raidId: raids[0] }),
      award({ character: 'Pugsy', itemId: 278992 }),
    ]);
    expect(await newest()).toContain(
      'recorded Test Blade for Aldo Tankard; recorded Barrow Bastion for Pugsy',
    );
    const [first, second] = one.loot?.awards ?? [];
    const two = await saved(one, [
      { ...first, reserved: undefined, character: 'Bree', personId: bree, raidId: raids[1] },
    ]);
    expect((await newest())[0]).toBe(
      'changed the winner from Aldo Tankard to Bree and the raid from Raid 1 to Raid 2 of ' +
        'Test Blade; removed Barrow Bastion, won by Pugsy',
    );
    expect(two.loot?.awards).toMatchObject([{ id: first?.id, reserved: false }]);
    expect(second?.id).not.toBe(first?.id);
  });

  it('knows no loot from not entered yet', async () => {
    const none = await saved(view, []);
    expect(none.loot?.awards).toEqual([]);
    expect((await newest())[0]).toBe('recorded that there was no loot');
  });

  it('remembers a full name once, so an alt never replaces a main', async () => {
    const one = await saved(view, [award({ personId: aldo })]);
    expect(one.officer?.characters).toEqual({ [aldo]: 'Aldo Tankard' });
    expect(await newest()).toContain('set the in-game name of Aldo to Aldo Tankard');
    const old = one.loot?.awards ?? [];
    const two = await saved(one, [...old, award({ personId: aldo, character: 'Aldo Altson' })]);
    expect(two.officer?.characters).toEqual({ [aldo]: 'Aldo Tankard' });
    // One word is not a full name, and what an officer enters by hand may be a nickname.
    await saved(two, [
      award({ personId: bree, character: 'Bree' }),
      award({ personId: bree, character: 'Bree the Healer', source: 'hand' }),
    ]);
    expect((await see(view.night.id)).officer?.characters).toEqual({ [aldo]: 'Aldo Tankard' });
  });
});

describe('afterwards', () => {
  it('stays when the night is finished, reopened or changed, and goes when it is deleted', async () => {
    const path = `nights/${view.night.id}`;
    let now = await saved(view, [award({ personId: aldo, raidId: raids[0] })]);
    const loot = now.loot;
    const patch = (body: object) =>
      ok<NightView>('PATCH', path, { version: now.nightVersion, ...body });
    now = await patch({ status: 'locked' });
    now = await ok('POST', `${path}/finish`, { version: now.nightVersion, raided: {} });
    now = await patch({ status: 'locked' });
    now = await patch({ status: 'open' });
    // The raid it dropped in is taken off the night.
    now = await patch({ raids: [{ id: raids[1], typeId: 'hyjal-summit', name: 'Raid 2' }] });
    expect(now.loot).toEqual(loot);
    // A correction to something else must still work.
    now = await saved(now, [...(loot?.awards ?? []), award({ character: 'Pugsy' })]);
    expect(now.loot?.awards).toHaveLength(2);
    await ok('DELETE', path);
    expect((await ok<LootView>('GET', 'loot')).awards).toEqual([]);
  });

  it('never changes a split', async () => {
    const split = () =>
      ok('POST', `nights/${view.night.id}/split`, { rosters: { slots: {}, benched: [] } });
    const before = await split();
    await saved(view, [award({ personId: aldo, raidId: raids[0] })]);
    expect(await split()).toEqual(before);
  });

  it('is open to everyone, without the links to raid nights', async () => {
    await saved(view, [award({ personId: aldo, raidId: raids[0] })]);
    const { status, body } = await call('GET', 'loot', undefined, null);
    expect(status).toBe(200);
    expect(body.awards).toMatchObject([
      { item: 'Test Blade', raid: 'Raid 1', night: { id: null } },
    ]);
    expect(JSON.stringify(body)).not.toContain(view.night.id);
    const forOfficers = await ok<LootView>('GET', 'loot');
    expect(forOfficers.awards[0]?.night.id).toBe(view.night.id);
  });

  it('lists every night, newest first, with alts under their main', async () => {
    await ok('POST', `nights/${view.night.id}/signups`, {
      name: 'Aldomage',
      className: 'Mage',
      spec: 'Fire',
      altOf: aldo,
    });
    view = await see(view.night.id);
    const alt = view.signups.find((p) => p.name === 'Aldomage')?.id ?? '';
    await saved(view, [award({ personId: alt, character: 'Aldomage' })]);
    const put = async (i: number) => {
      const id = `night-${String(i).padStart(3, '0')}`;
      const startTime = new Date(Date.UTC(2027, 1, 1 + i)).toISOString();
      await w.services.store.put('night', id, { ...view.night, id, startTime }, null);
      const awards = Array.from({ length: 20 }, (_, n) => ({
        ...award({ personId: aldo }),
        id: `${i}-${n}`,
      }));
      await w.services.store.put('loot', id, { awards }, null);
    };
    await Promise.all(Array.from({ length: 150 }, (_, i) => put(i)));
    const { awards, people } = await ok<LootView>('GET', 'loot');
    expect(awards).toHaveLength(3001);
    expect(awards[0]?.night.id).toBe('night-149');
    expect(awards.at(-1)).toMatchObject({ character: 'Aldomage', raid: null });
    expect(people).toEqual({
      [aldo]: { name: 'Aldo', player: aldo },
      [alt]: { name: 'Aldomage', player: aldo },
    });
  });
});

describe('the Loot tab', () => {
  const connect = async () => {
    const { version } = await ok<{ version: string }>('GET', 'settings');
    const googleLink = 'made-up-id'.repeat(4);
    await ok('PATCH', 'settings', { version, googleLink });
  };

  it('follows every change, and a Google problem does not stop saving', async () => {
    await connect();
    const one = await saved(view, [award({ personId: aldo, raidId: raids[0] })]);
    const rows = () => w.tabs.get('loot')?.rows.slice(1);
    const row = ['2027-01-05', 'Test Hyjal', 'Raid 1', 'Test Blade', 101, 'Aldo Tankard', 'Aldo'];
    expect(rows()).toEqual([[...row, 'Yes', 'No']]);

    w.down = true;
    const two = await saved(one, []);
    expect(two.loot?.awards).toEqual([]);
    expect(two.officer?.google?.error).toBe('Google did not answer');
    w.down = false;
    const again = await ok<NightView>('POST', `nights/${view.night.id}/google-sheet`);
    expect(again.officer?.google?.error).toBeNull();
    expect(rows()).toEqual([]);

    await saved(two, [award({ personId: aldo })]);
    await ok('DELETE', `nights/${view.night.id}`);
    expect(rows()).toEqual([]);
  });

  it('is made once, emptied before each write and locked once', () => {
    const rows = [['Item'], ['=1+1']];
    const text = JSON.stringify(listChanges([], 'loot', 'Loot', rows, 'planner@example.com'));
    expect(text).toContain('"title":"Loot"');
    expect(text).toContain('{"stringValue":"=1+1"}');
    expect(text).toContain('addProtectedRange');
    const own = { sheetId: tabNumber('loot'), title: 'Renamed', rowCount: 900, guarded: true };
    const later = JSON.stringify(listChanges([own], 'loot', 'Loot', rows, ''));
    expect(later).toContain('"rowCount":900');
    expect(later).toContain('"fields":"userEnteredValue"');
    expect(later).not.toMatch(/addSheet|addProtectedRange/);
    const other = { sheetId: 5, title: 'loot' };
    expect(JSON.stringify(listChanges([other], 'loot', 'Loot', rows, ''))).toContain(
      '"title":"Loot (raid planner)"',
    );
  });
});
