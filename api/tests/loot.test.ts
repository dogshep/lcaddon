import type {
  ActivityView,
  Award,
  ConsumeNights,
  HomeView,
  LootView,
  NewAward,
  NightSummary,
  NightView,
  Rosters,
} from '@raid/shared';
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
    expect(one.characters).toEqual({ [aldo]: 'Aldo Tankard' });
    expect(await newest()).toContain('set the in-game name of Aldo to Aldo Tankard');
    const old = one.loot?.awards ?? [];
    const two = await saved(one, [...old, award({ personId: aldo, character: 'Aldo Altson' })]);
    expect(two.characters).toEqual({ [aldo]: 'Aldo Tankard' });
    // One word is not a full name, and what an officer enters by hand may be a nickname.
    await saved(two, [
      award({ personId: bree, character: 'Bree' }),
      award({ personId: bree, character: 'Bree the Healer', source: 'hand' }),
    ]);
    expect((await see(view.night.id)).characters).toEqual({ [aldo]: 'Aldo Tankard' });
  });
});

describe('names for armory links', () => {
  it('come from loot won, also when no name is saved', async () => {
    const one = await saved(view, [award({ personId: aldo })]);
    await ok('PUT', 'characters', { person: aldo, name: null });
    const { characters, seen } = await see(one.night.id);
    expect(characters).toEqual({});
    expect(seen).toEqual({ [aldo]: 'Aldo Tankard' });
  });

  it('do not come from loot typed in by hand', async () => {
    const one = await saved(view, [award({ personId: aldo, source: 'hand' })]);
    expect(one.seen).toEqual({});
  });
});

describe('names and icons', () => {
  const thing = JSON.stringify({ name: 'Looked-up Thing', quality: 4, icon: 'inv_misc_01' });
  const info = { name: 'Looked-up Thing', quality: 4, icon: 'inv_misc_01' };
  const asked = () => w.reads.filter((url) => url.includes('wowhead'));

  it('are looked up once, for old loot too, with nothing but the number', async () => {
    w.items = { 900001: thing };
    const { items } = await saved(view, [award({ itemId: 900001 }), award({ itemId: 900001 })]);
    expect(items).toEqual({ 900001: info });
    const loot = await ok<LootView>('GET', 'loot');
    expect(loot.items).toEqual({ 900001: info });
    expect(loot.awards[0]?.item).toBe('Looked-up Thing');
    expect(asked()).toEqual(['https://nether.wowhead.com/forever/tooltip/item/900001']);
  });

  it('never stop loot, and are tried again after an hour', async () => {
    w.items = { 900002: '{"name":"Bad","quality":4,"icon":"../evil"}' };
    const now = await saved(view, [award({ itemId: 900001 }), award({ itemId: 900002 })]);
    expect(now.items).toEqual({});
    expect(now.loot?.awards).toHaveLength(2);
    w.items = { 900001: thing };
    await see(view.night.id);
    expect(asked()).toHaveLength(2);
    w.clock = new Date(w.clock.getTime() + 3_600_000);
    expect((await see(view.night.id)).items).toEqual({ 900001: info });
  });

  it('keep the roll, and log a change to it', async () => {
    const one = await saved(view, [award({ roll: 'MS' })]);
    const [first] = one.loot?.awards ?? [];
    expect(first?.roll).toBe('MS');
    await saved(one, [{ ...first, roll: 'OS', offspec: true }]);
    expect((await newest())[0]).toBe('changed the roll from MS to OS of Test Blade');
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

describe('loot without a raid night', () => {
  const record = (typeId = 'onyxias-lair', date = '2027-01-04', key: string | null = KEY) =>
    call('POST', 'loot', { typeId, date }, key);

  it('has one record for a raid and a day', async () => {
    const { id } = (await record()).body;
    const { night } = await see(id);
    expect(night).toMatchObject({ title: "Onyxia's Lair", status: 'finished', lootOnly: true });
    expect(night.startTime).toBe('2027-01-05T01:00:00.000Z');
    expect(await newest()).toContain('started a loot-only record for Mon Jan 4');
    expect((await record()).body.id).toBe(id);
    expect((await record('hyjal-summit')).body.id).not.toBe(id);
    expect((await record('onyxias-lair', '2027-01-03')).body.id).not.toBe(id);
  });

  it('is for officers, a known raid and a day that has come', async () => {
    expect((await record('onyxias-lair', '2027-01-04', null)).status).toBe(401);
    expect((await record('made-up-raid')).status).toBe(400);
    expect((await record('onyxias-lair', '2027-01-05')).status).toBe(200);
    expect((await record('onyxias-lair', '2027-01-06')).status).toBe(400);
  });

  it('saves loot for people from other nights, and shows it to everyone', async () => {
    const { id } = (await record()).body;
    const only = await see(id);
    const raidId = only.night.raids[0]?.id ?? '';
    await saved(only, [award({ personId: aldo, raidId }), award({ character: 'Zed Farrow' })]);
    const { body } = await call('GET', 'loot', undefined, null);
    expect(body.awards).toMatchObject([
      { character: 'Aldo Tankard', raid: "Onyxia's Lair", night: { id: null } },
      { character: 'Zed Farrow' },
    ]);
    expect(body.people[aldo]?.name).toBe('Aldo');
    await ok('DELETE', `nights/${id}`);
    expect((await ok<LootView>('GET', 'loot')).awards).toEqual([]);
  });

  it('is not a raid night anywhere else', async () => {
    const { version } = await ok<{ version: string }>('GET', 'settings');
    await ok('PATCH', 'settings', { version, googleLink: 'made-up-id'.repeat(4) });
    const { id } = (await record('hyjal-summit')).body;
    const only = await saved(await see(id), [award()]);
    await ok('POST', `nights/${id}/google-sheet`);
    expect(w.tabs.has('loot')).toBe(true);
    expect(w.tabs.has(id)).toBe(false);

    const home = await ok<HomeView>('GET', 'home');
    expect(home.nights.map((n) => n.id)).not.toContain(id);
    const consumes = await ok<ConsumeNights>('GET', 'consumes');
    expect(consumes.nights.map((n) => n.id)).toEqual([view.night.id]);
    expect(await ok('GET', 'attendance')).toMatchObject({ nights: [], raidTypes: [] });
    // A week with only loot must not count as a week people could have raided.
    expect((await see(view.night.id)).officer?.missing?.weeks).toBe(0);
    const list = await ok<NightSummary[]>('GET', 'nights');
    expect(list.filter((n) => n.lootOnly).map((n) => n.id)).toEqual([id]);

    for (const [method, path, body] of [
      ['PATCH', '', { version: only.nightVersion, status: 'open' }],
      ['POST', '/finish', { version: only.nightVersion, raided: {} }],
      ['POST', '/signups', { name: 'Bo', className: 'Mage', spec: 'Fire' }],
      ['PUT', '/rosters', { version: null, rosters: { slots: {}, benched: [] } }],
    ] as const) {
      expect([path, (await call(method, `nights/${id}${path}`, body)).status]).toEqual([path, 409]);
    }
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
    const one = await saved(view, [award({ personId: aldo, raidId: raids[0], roll: 'MS' })]);
    const rows = () => w.tabs.get('loot')?.rows.slice(1);
    const row = ['2027-01-05', 'Test Hyjal', 'Raid 1', 'Test Blade', 101, 'Aldo Tankard', 'Aldo'];
    expect(rows()).toEqual([[...row, 'Yes', 'No', 'MS']]);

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
