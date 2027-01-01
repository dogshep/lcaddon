import {
  type ActivityView,
  type AttendanceView,
  type KnownPerson,
  type NightView,
  nightText,
  type Rosters,
  type SettingsView,
} from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import {
  csv,
  discordId,
  EVENT,
  eventJson,
  type FakeSignup,
  KEY,
  type World,
  world,
} from './samples.ts';

let w: World;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  // The page sends and receives JSON, so check what really goes out.
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

async function ok<T>(method: string, path: string, body?: unknown): Promise<T> {
  const reply = await call(method, path, body);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

const HYJAL = { typeId: 'hyjal-summit', sheetLink: 'https://softres.it/raid/Ab12Cd34' };

async function newNight(
  raids: object[] = [
    { ...HYJAL, name: 'Raid 1' },
    { ...HYJAL, name: 'Raid 2' },
  ],
) {
  const { id } = await ok<{ id: string }>('POST', 'nights', {
    eventLink: `https://raid-helper.xyz/event/${EVENT}`,
    raids,
  });
  return id;
}

const see = (id: string) => ok<NightView>('GET', `nights/${id}`);
const later = (seconds: number) => {
  w.clock = new Date(w.clock.getTime() + seconds * 1000);
};

const PEOPLE: FakeSignup[] = [
  { n: 1, name: 'Aldo', spec: 'Protection' },
  { n: 2, name: 'Bree', spec: 'Holy1' },
  { n: 3, name: 'Cato', spec: 'Fire' },
];

beforeEach(() => {
  w = world(PEOPLE, csv([{ n: 1, name: 'Aldotank' }, { name: 'Pugsy' }]));
});

describe('a night signed up for elsewhere', () => {
  const noSignup = () =>
    ok<{ id: string }>('POST', 'nights', {
      title: 'Test Hyjal',
      startTime: '2027-01-06T01:00:00.000Z',
      raids: [{ ...HYJAL, name: 'Raid 1' }],
    });
  const add = (id: string) => call('POST', `nights/${id}/signups/reserves`, {});

  it('adds everyone who reserved, once', async () => {
    w = world(
      [],
      csv([
        { n: 1, name: 'Aldo Tank' },
        { n: 1, name: 'Aldo Tank', item: 'Test Ring', itemId: 102 },
        { n: 1, name: 'Aldo Alt' },
        { name: 'Pugsy' },
      ]).replace(',Pugsy,,,Warrior,Fury', ',Pugsy,,,Rogue,Outlaw'),
    );
    const { id } = await noSignup();
    const first = await add(id);
    expect(first.status).toBe(200);
    const data = first.body as NightView;
    expect(data.signups).toMatchObject([
      { name: 'Aldo Tank', className: 'Warrior', spec: 'Fury', role: 'melee', manual: true },
      { name: 'Pugsy', className: 'Rogue', spec: 'Outlaw', role: null },
    ]);
    // The same Discord user has the same id as in Raid-Helper, so later weeks match by themselves.
    expect(data.signups[0]?.id).toBe(data.sheets[0]?.reserves[0]?.playerId);
    // Pugsy has no Discord user on the sheet, so the match is saved.
    expect(data.matches[data.signups[1]?.id ?? '']).toBe('pugsy');

    expect(await add(id)).toMatchObject({ status: 400 });
    expect((await see(id)).signups).toHaveLength(2);
  });

  it('leaves nights with a Raid-Helper signup alone', async () => {
    const id = await newNight();
    expect(await add(id)).toMatchObject({ status: 400 });
    expect((await see(id)).signups).toHaveLength(3);
  });
});

describe('a new night', () => {
  it('takes its title, time, signups and reserves from the two links', async () => {
    const data = await see(await newNight());
    expect(data.night).toMatchObject({
      title: 'Test Hyjal',
      startTime: '2027-01-06T01:00:00.000Z',
    });
    expect(data.signups.map((s) => s.name)).toEqual(['Aldo', 'Bree', 'Cato']);
    expect(data.sheets).toHaveLength(1);
    expect(data.sheets[0]?.reserves[0]?.playerId).toBe(data.signups[0]?.id);
  });

  it('only reads the two known sites', async () => {
    await newNight();
    expect(new Set(w.reads)).toEqual(
      new Set([
        `https://raid-helper.xyz/api/v4/events/${EVENT}`,
        'https://softres.it/api/raid/Ab12Cd34/csv',
      ]),
    );
  });

  it('works without a Raid-Helper event', async () => {
    const { id } = await ok<{ id: string }>('POST', 'nights', {
      startTime: '2027-01-08T01:00:00.000Z',
      raids: [{ typeId: 'barrow-deeps', name: 'Tens' }],
    });
    const data = await ok<NightView>('POST', `nights/${id}/signups`, {
      name: 'Walkin',
      className: 'Mage',
      spec: 'Fire',
    });
    expect(data.signups[0]).toMatchObject({ name: 'Walkin', role: 'ranged', manual: true });
    const after = await ok<NightView>('PATCH', `nights/${id}/signups/${data.signups[0]?.id}`, {
      remove: true,
    });
    expect(after.signups).toEqual([]);
  });

  it('refuses a name that is already signed up', async () => {
    const id = await newNight();
    const { signups } = await ok<NightView>('GET', `nights/${id}`);
    const name = signups.find((p) => p.status !== 'absent')?.name.toUpperCase();
    const reply = await call('POST', `nights/${id}/signups`, {
      name,
      className: 'Mage',
      spec: 'Fire',
    });
    expect(reply.status).toBe(400);
    expect(reply.body.error).toContain('already on the list');
  });

  it('explains bad input', async () => {
    const reply = await call('POST', 'nights', {
      eventLink: 'https://example.com',
      raids: [HYJAL],
    });
    expect(reply.status).toBe(400);
    expect((await call('GET', 'nights/missing')).status).toBe(404);
  });
});

describe('privacy', () => {
  it('never sends or stores a Discord ID or username', async () => {
    const id = await newNight();
    const everything = JSON.stringify([
      await call('GET', `nights/${id}`, undefined, null),
      await call('GET', `nights/${id}`),
      ...(await Promise.all(
        (['night', 'signups', 'sheet', 'rosters', 'matches', 'settings', 'saves'] as const).map(
          (k) => w.services.store.list(k),
        ),
      )),
    ]);
    for (const { n } of PEOPLE) expect(everything).not.toContain(discordId(n));
    expect(everything).not.toContain('secret_user');
  });

  it('shows pairs to officers only', async () => {
    const id = await newNight();
    const [a, b] = (await see(id)).signups;
    const { version } = await ok<SettingsView>('GET', 'settings');
    await ok('PATCH', 'settings', { version, pairs: [{ a: a?.id, b: b?.id, kind: 'apart' }] });
    expect((await see(id)).officer?.pairs).toHaveLength(1);
    const open = await call('GET', `nights/${id}`, undefined, null);
    expect(open.body.officer).toBeNull();
    expect(JSON.stringify(open.body)).not.toContain('apart');
  });
});

describe('the officer link', () => {
  it('is needed for every change', async () => {
    const id = await newNight();
    const calls: [string, string][] = [
      ['GET', 'nights'],
      ['POST', 'nights'],
      ['PATCH', `nights/${id}`],
      ['DELETE', `nights/${id}`],
      ['POST', `nights/${id}/finish`],
      ['POST', `nights/${id}/google-sheet`],
      ['PUT', `nights/${id}/notes/someone`],
      ['POST', `nights/${id}/signups`],
      ['PATCH', `nights/${id}/signups/x`],
      ['POST', `nights/${id}/split`],
      ['PUT', `nights/${id}/rosters`],
      ['POST', 'sheets/Ab12Cd34/paste'],
      ['PUT', 'matches'],
      ['GET', 'settings'],
      ['PATCH', 'settings'],
    ];
    for (const [method, path] of calls) {
      expect([path, (await call(method, path, {}, null)).status]).toEqual([path, 401]);
      expect([path, (await call(method, path, {}, 'wrong')).status]).toEqual([path, 401]);
    }
  });

  it('lets nobody in when no key is set', async () => {
    w.services.firstOfficerKey = undefined;
    expect((await call('GET', 'nights', undefined, '')).status).toBe(401);
  });
});

describe('refreshing', () => {
  it('reads the sites about once a minute at most', async () => {
    const id = await newNight();
    const before = w.reads.length;
    await call('POST', `nights/${id}/refresh`, undefined, null);
    later(45);
    await call('POST', `nights/${id}/refresh`, undefined, null);
    expect(w.reads.length).toBe(before);
    // A page that asks every minute can be a little early.
    later(10);
    await Promise.all([1, 2, 3].map(() => call('POST', `nights/${id}/refresh`, undefined, null)));
    expect(w.reads.length).toBe(before + 2);
  });

  it('keeps the last good data when a site is down', async () => {
    const id = await newNight();
    const good = await see(id);
    w.down = true;
    later(61);
    const data = await ok<NightView>('POST', `nights/${id}/refresh`);
    expect(data.signups).toEqual(good.signups);
    expect(data.signupsRefreshedAt).toBe(good.signupsRefreshedAt);
    expect(data.signupsError).toContain('did not answer');
    expect(data.sheets[0]?.reserves).toHaveLength(2);
    expect(data.sheets[0]?.error).toContain('did not answer');
  });

  it('takes a pasted export when softres.it cannot be read', async () => {
    w.down = true;
    const { id } = await ok<{ id: string }>('POST', 'nights', {
      startTime: '2027-01-08T01:00:00.000Z',
      raids: [{ ...HYJAL, name: 'Raid 1' }],
    });
    await ok('POST', 'sheets/Ab12Cd34/paste', { csv: csv([{ name: 'Pugsy' }]) });
    expect((await see(id)).sheets[0]).toMatchObject({ source: 'pasted', error: null });
  });

  it('keeps corrected specs', async () => {
    const id = await newNight();
    const cato = (await see(id)).signups[2]?.id;
    await ok('PATCH', `nights/${id}/signups/${cato}`, { className: 'Priest', spec: 'Holy' });
    later(61);
    const data = await ok<NightView>('POST', `nights/${id}/refresh`);
    expect(data.signups[2]).toMatchObject({ className: 'Priest', role: 'healer' });
  });
});

describe('rosters', () => {
  const save = (id: string, version: string | null, rosters: Rosters) =>
    call('PUT', `nights/${id}/rosters`, { version, rosters });

  it('suggests a split without saving it', async () => {
    const id = await newNight();
    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    expect(Object.values(rosters.slots).flat().filter(Boolean)).toHaveLength(3);
    expect((await see(id)).rostersVersion).toBeNull();
  });

  it('refuses to overwrite another officer', async () => {
    const id = await newNight();
    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    expect((await save(id, null, rosters)).status).toBe(200);
    expect((await save(id, null, rosters)).status).toBe(409);
    const { rostersVersion } = await see(id);
    expect((await save(id, rostersVersion, rosters)).status).toBe(200);
  });

  it('refuses strangers, crowds and people in two raids at once', async () => {
    const id = await newNight();
    const { night, signups } = await see(id);
    const [r1 = '', r2 = ''] = night.raids.map((r) => r.id);
    const aldo = { id: signups[0]?.id ?? '', pinned: false };
    const tries: Rosters['slots'][] = [
      { [r1]: [{ id: 'stranger', pinned: false }] },
      { [r1]: Array(21).fill(null) },
      { [r1]: [aldo], [r2]: [aldo] },
      { nowhere: [aldo] },
    ];
    for (const slots of tries) {
      expect((await save(id, null, { slots, benched: [] })).status).toBe(400);
    }
  });

  it('stay as they are once locked, and flag what changed', async () => {
    const id = await newNight();
    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    await save(id, null, rosters);
    const { nightVersion } = await see(id);
    const locked = await ok<NightView>('PATCH', `nights/${id}`, {
      version: nightVersion,
      status: 'locked',
    });
    expect(locked.flags).toEqual([]);
    expect((await save(id, locked.rostersVersion, rosters)).status).toBe(409);
    expect((await call('POST', `nights/${id}/split`)).status).toBe(409);

    w.event = eventJson([
      { n: 1, name: 'Aldo', spec: 'Fury' },
      { n: 2, name: 'Bree', as: 'Absence' },
      { n: 4, name: 'Dune' },
    ]);
    later(61);
    const data = await ok<NightView>('POST', `nights/${id}/refresh`);
    expect(data.rosters).toEqual(rosters);
    expect(data.flags.map((f) => [f.name, f.kind])).toEqual([
      ['Aldo', 'changed'],
      ['Dune', 'new'],
      ['Bree', 'cancelled'],
      ['Cato', 'cancelled'],
    ]);
    // Cato left the event, but the roster still needs their name.
    expect(data.gone.map((x) => x.name)).toEqual(['Cato']);
  });

  it('refuses a change to a night another officer just changed', async () => {
    const id = await newNight();
    const { nightVersion } = await see(id);
    await ok('PATCH', `nights/${id}`, { version: nightVersion, title: 'First' });
    const second = await call('PATCH', `nights/${id}`, { version: nightVersion, title: 'Second' });
    expect(second.status).toBe(409);
    expect((await see(id)).night.title).toBe('First');
  });
});

describe('matching and settings', () => {
  it('remembers an officer match', async () => {
    const id = await newNight();
    const cato = (await see(id)).signups[2]?.id ?? '';
    await ok('PUT', 'matches', { person: cato, character: ' PUGSY ' });
    expect((await see(id)).matches).toEqual({ [cato]: 'pugsy' });
    await ok('PUT', 'matches', { person: cato, character: null });
    expect((await see(id)).matches).toEqual({});
  });

  it('shows someone added by hand under the character they are matched to', async () => {
    const id = await newNight();
    const person = { className: 'Mage', spec: 'Fire' };
    await ok('POST', `nights/${id}/signups`, { name: 'Pug from trade', ...person });
    const added = (data: NightView) => data.signups.find((x) => x.manual);
    const pug = added(await see(id))?.id ?? '';
    const cato = (await see(id)).signups[2]?.id ?? '';
    await ok('PUT', 'matches', { person: pug, character: 'Pugsy' });

    const data = await see(id);
    expect(added(data)).toMatchObject({ id: pug, name: 'Pugsy', addedAs: 'Pug from trade' });
    const slots = { [data.night.raids[0]?.id ?? '']: [{ id: pug, pinned: false }] };
    const rosters = { slots, benched: [] };
    await ok('PUT', `nights/${id}/rosters`, { version: data.rostersVersion, rosters });
    const { rostersVersion } = await see(id);
    const nobody = { slots: {}, benched: [] };
    await ok('PUT', `nights/${id}/rosters`, { version: rostersVersion, rosters: nobody });
    const { entries } = await ok<ActivityView>('GET', 'activity');
    expect(entries.some((x) => /took Pugsy|Pugsy.*Raid 1/.test(x.text))).toBe(true);

    await ok('PUT', 'matches', { person: pug, character: null });
    expect(added(await see(id))).toMatchObject({ name: 'Pug from trade' });
    expect(added(await see(id))).not.toHaveProperty('addedAs');

    // People who signed up themselves keep the name they are known by.
    await ok('PUT', 'matches', { person: cato, character: 'Pugsy' });
    expect((await see(id)).signups[2]?.name).toBe('Cato');
  });

  it('keeps the matched name on a locked and a finished night', async () => {
    const id = await newNight();
    const person = { className: 'Mage', spec: 'Fire' };
    await ok('POST', `nights/${id}/signups`, { name: 'Pug from trade', ...person });
    const pug = (await see(id)).signups.find((x) => x.manual)?.id ?? '';
    await ok('PUT', 'matches', { person: pug, character: 'Pugsy' });
    const { nightVersion: version } = await see(id);
    await ok('PATCH', `nights/${id}`, { version, status: 'locked' });
    expect((await see(id)).flags).toEqual([]);
    const raid = (await see(id)).night.raids[0]?.id ?? '';
    await ok('POST', `nights/${id}/finish`, {
      version: (await see(id)).nightVersion,
      raided: { [raid]: [pug] },
    });
    // A later sheet at the same link must not change what the night shows.
    w.sheet = csv([]);
    expect((await see(id)).signups.find((x) => x.id === pug)?.name).toBe('Pugsy');
    const { players } = await ok<AttendanceView>('GET', 'attendance');
    expect(players.map((p) => p.name)).toContain('Pugsy');
  });

  it('remembers an in-game name, which everyone on the page may see', async () => {
    const id = await newNight();
    const cato = (await see(id)).signups[2]?.id ?? '';
    await ok('PUT', 'characters', { person: cato, name: '  Cato   Ironfoot ' });
    await ok('PUT', 'characters', { person: 'someone-else', name: 'Not Here' });
    expect((await see(id)).characters).toEqual({ [cato]: 'Cato Ironfoot' });
    const open = await handle(w.services, {
      method: 'GET',
      path: `nights/${id}`,
      key: null,
      body: {},
    });
    expect(open.body).toMatchObject({ characters: { [cato]: 'Cato Ironfoot' }, officer: null });
    for (const name of ['a;b', 'a|b', 'a\nb', 'x', 'x'.repeat(49)]) {
      expect((await call('PUT', 'characters', { person: cato, name })).status).toBe(400);
    }
    await ok('PUT', 'characters', { person: cato, name: null });
    expect((await see(id)).characters).toEqual({});
  });

  it('remembers who can also tank or heal, for officers only', async () => {
    const id = await newNight();
    const bree = (await see(id)).signups[1]?.id ?? '';
    const put = (className: string, specs: string[]) =>
      call('PUT', 'backups', { person: bree, className, specs });
    expect((await put('Paladin', ['Protection'])).status).toBe(200);
    expect((await put('Druid', ['Guardian', 'Restoration'])).status).toBe(200);
    const again = await see(await newNight());
    expect(again.officer?.backups[bree]).toEqual([
      { className: 'Paladin', spec: 'Protection' },
      { className: 'Druid', spec: 'Guardian' },
      { className: 'Druid', spec: 'Restoration' },
    ]);
    const open = await call('GET', `nights/${id}`, undefined, null);
    expect(open.body.officer).toBeNull();
    expect(JSON.stringify(open.body)).not.toContain('Guardian');

    // Damage specs only count for a class that can heal, and specs of another class never do.
    for (const specs of [['Guardian'], ['Protection', 'Nonsense']]) {
      expect((await put('Paladin', specs)).status).toBe(400);
    }
    expect((await put('Warrior', ['Fury'])).status).toBe(400);
    expect((await put('Paladin', ['Protection', 'Retribution'])).status).toBe(200);
    await put('Druid', []);
    expect((await see(id)).officer?.backups[bree]).toHaveLength(2);
    await put('Paladin', []);
    expect((await see(id)).officer?.backups).toEqual({});
  });

  it('remembers anchors, for officers only', async () => {
    const id = await newNight();
    const [aldo = '', bree = ''] = (await see(id)).signups.map((p) => p.id);
    const put = (person: string, anchor: boolean, key?: string | null) =>
      call('PUT', 'anchors', { person, anchor }, key);
    expect((await put(aldo, true, null)).status).toBe(401);
    // Two officers at once.
    const replies = await Promise.all([put(aldo, true), put(bree, true)]);
    expect(replies.map((r) => r.status)).toEqual([200, 200]);
    const again = await see(await newNight());
    expect(again.officer?.anchors.sort()).toEqual([aldo, bree].sort());
    await put(aldo, false);
    expect((await see(id)).officer?.anchors).toEqual([bree]);

    const { entries } = await ok<ActivityView>('GET', 'activity');
    const texts = entries.map((x) => x.text).filter((x) => x.includes('anchor'));
    expect(texts).toEqual(Array(3).fill('changed the anchors'));
  });

  it('spreads the anchors when splitting', async () => {
    const mages = Array.from({ length: 24 }, (_, i) => ({ n: i + 1, name: `M${i}`, spec: 'Fire' }));
    w = world(mages, csv([]));
    const id = await newNight();
    const first = async () => {
      const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
      return Object.values(rosters.slots).map((x) => x.flatMap((slot) => (slot ? [slot.id] : [])));
    };
    const pair = (await first())[0]?.slice(0, 2) ?? [];
    for (const person of pair) await ok('PUT', 'anchors', { person, anchor: true });
    const now = await first();
    expect(now.map((raid) => pair.filter((x) => raid.includes(x)).length)).toEqual([1, 1]);
  });

  it('changes nothing that anyone but an officer gets when there are anchors', async () => {
    const { version } = await ok<SettingsView>('GET', 'settings');
    const googleLink = `https://docs.google.com/spreadsheets/d/${'made-up-id'.repeat(4)}/edit`;
    await ok('PATCH', 'settings', { version, googleLink });
    const id = await newNight();
    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    await ok('PUT', `nights/${id}/rosters`, { version: null, rosters });
    const everything = async () => {
      await ok('POST', `nights/${id}/google-sheet`);
      return {
        raider: await call('GET', `nights/${id}`, undefined, null),
        refreshed: await call('POST', `nights/${id}/refresh`, {}, null),
        home: await call('GET', 'home', undefined, null),
        loot: await call('GET', 'loot', undefined, null),
        picture: await ok('GET', `nights/${id}/rosters/picture`),
        addon: nightText(await see(id), {}, w.clock),
        sheet: [...w.tabs.values()],
      };
    };
    const before = structuredClone(await everything());
    const people = (await see(id)).signups;
    for (const { id: person } of people) await ok('PUT', 'anchors', { person, anchor: true });
    expect((await see(id)).officer?.anchors).toHaveLength(people.length);
    const after = await everything();
    expect(after).toEqual(before);
    expect(after.sheet).not.toHaveLength(0);
    expect(JSON.stringify(after)).not.toMatch(/anchor/i);
  });

  it('uses changed targets for new raids', async () => {
    const { version, targets } = await ok<SettingsView>('GET', 'settings');
    const hyjal = targets['hyjal-summit'];
    await ok('PATCH', 'settings', {
      version,
      targets: { ...targets, 'hyjal-summit': { ...hyjal, healers: { min: 5, max: 6 } } },
    });
    const data = await see(await newNight());
    expect(data.night.raids[0]?.targets.healers).toEqual({ min: 5, max: 6 });
    expect((await call('PATCH', 'settings', { version, importantItems: [] })).status).toBe(409);
  });
});

describe('finishing a night', () => {
  async function finished() {
    const id = await newNight();
    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    await ok('PUT', `nights/${id}/rosters`, { version: null, rosters });
    const { nightVersion } = await see(id);
    const path = `nights/${id}/finish`;
    const [raid] = Object.keys(rosters.slots).filter((r) => rosters.slots[r]?.some(Boolean));
    const here = (rosters.slots[raid ?? ''] ?? []).flatMap((s) => (s ? [s.id] : []));
    const raided = { [raid ?? '']: here.slice(0, 2) };
    expect((await call('POST', path, { version: nightVersion, raided })).status).toBe(409);
    const locked = await ok<NightView>('PATCH', `nights/${id}`, {
      version: nightVersion,
      status: 'locked',
    });
    const strangers = { version: locked.nightVersion, raided: { [raid ?? '']: ['stranger'] } };
    expect((await call('POST', path, strangers)).status).toBe(400);
    return {
      id,
      raided: here.slice(0, 2),
      view: await ok<NightView>('POST', path, { version: locked.nightVersion, raided }),
    };
  }

  async function thursday() {
    const event = JSON.parse(w.event);
    w.event = JSON.stringify({ ...event, startTime: event.startTime + 2 * 24 * 3600 });
    return newNight();
  }

  it('saves the people who raided for the rest of the week', async () => {
    const { id, raided } = await finished();
    expect((await see(id)).saves).toEqual([]);
    const next = await thursday();
    expect((await see(next)).saves.map((s) => s.id).sort()).toEqual([...raided].sort());
    expect((await see(next)).officer?.unfinished).toEqual([]);

    const { nightVersion } = await see(id);
    await ok('PATCH', `nights/${id}`, { version: nightVersion, status: 'locked' });
    expect((await see(next)).saves).toEqual([]);
    expect((await see(next)).officer?.unfinished.map((n) => n.id)).toEqual([id]);

    await ok('DELETE', `nights/${id}`);
    expect((await see(next)).officer?.unfinished).toEqual([]);
  });

  it('keeps the night as it was', async () => {
    const { id, view } = await finished();
    w.event = eventJson([]);
    w.sheet = csv([]);
    later(61);
    expect(await ok<NightView>('POST', `nights/${id}/refresh`)).toEqual(view);
    await newNight(); // Reads the same sheet again, now empty.
    expect((await see(id)).sheets[0]?.reserves).toHaveLength(2);
  });
});

describe('who really raided', () => {
  /** Aldo and Bree are on Raid 1 of a locked night. Cato has no spot. */
  async function locked() {
    const id = await newNight();
    const { signups, night } = await see(id);
    const [aldo = '', bree = '', cato = ''] = signups.map((p) => p.id);
    const [r1 = '', r2 = ''] = night.raids.map((r) => r.id);
    const slots = { [r1]: [aldo, bree].map((x) => ({ id: x, pinned: false })) };
    await ok('PUT', `nights/${id}/rosters`, { version: null, rosters: { slots, benched: [] } });
    const { nightVersion: version } = await see(id);
    await ok('PATCH', `nights/${id}`, { version, status: 'locked' });
    return { id, aldo, bree, cato, r1, r2 };
  }
  const send = async (id: string, raided: object) => {
    later(1); // The log is sorted by time.
    return call('POST', `nights/${id}/finish`, { version: (await see(id)).nightVersion, raided });
  };
  const log = async () => (await ok<ActivityView>('GET', 'activity')).entries[0]?.text;
  const attended = async () =>
    Object.fromEntries(
      (await ok<AttendanceView>('GET', 'attendance')).players.map((p) => [
        p.name,
        Object.values(p.nights).map((n) => n.result),
      ]),
    );

  it('takes a fill-in, who stays in that raid this week', async () => {
    const { id, aldo, cato, r1, r2 } = await locked();
    expect((await send(id, { [r1]: [aldo], [r2]: [cato] })).status).toBe(200);
    expect(await log()).toBe(
      'finished the night; marked as not raiding: Bree; filled in: Cato (Raid 2)',
    );
    const next = await see(await newNightOn(2));
    expect(next.saves.map((x) => [x.id, x.raid])).toEqual([
      [aldo, 'Raid 1'],
      [cato, 'Raid 2'],
    ]);
    expect(await attended()).toEqual({ Aldo: ['raided'], Bree: ['absent'], Cato: ['raided'] });
  });

  async function newNightOn(days: number) {
    const event = JSON.parse(w.event);
    w.event = JSON.stringify({ ...event, startTime: event.startTime + days * 24 * 3600 });
    return newNight();
  }

  describe('two 10-player nights in one week', () => {
    const plan = (day: number, sheet: string) =>
      ok<{ id: string }>('POST', 'nights', {
        title: 'Barrow Deeps',
        startTime: `2027-01-0${day + 1}T01:00:00.000Z`,
        raids: [
          {
            typeId: 'barrow-deeps',
            name: 'Group 1',
            sheetLink: `https://softres.it/raid/${sheet}`,
          },
        ],
      });
    const aldo = { name: 'Aldo', className: 'Mage', spec: 'Fire' };

    /** Aldo raids on Sunday and signs up for Monday too. */
    async function sundayThenMonday(mondaySheet: string) {
      const sunday = (await plan(3, 'Sunday12')).id;
      const monday = (await plan(4, mondaySheet)).id;
      const reminded = (await see(monday)).officer?.unfinished.map((n) => n.id);
      const { signups, night } = await ok<NightView>('POST', `nights/${sunday}/signups`, aldo);
      await ok('POST', `nights/${monday}/signups`, aldo);
      const { nightVersion: version } = await see(sunday);
      await ok('PATCH', `nights/${sunday}`, { version, status: 'locked' });
      const raided = { [night.raids[0]?.id ?? '']: [signups[0]?.id] };
      expect((await send(sunday, raided)).status).toBe(200);
      const split = await ok<Rosters>('POST', `nights/${monday}/split`);
      return {
        reminded: reminded?.includes(sunday),
        saves: (await see(monday)).saves.map((x) => x.raid),
        placed: Object.values(split.slots).flat().filter(Boolean).length,
      };
    }

    it('are separate, and a character gets one of them', async () => {
      expect(await sundayThenMonday('Monday12')).toEqual({
        reminded: false,
        saves: ['Group 1, Sun Jan 3'],
        placed: 0,
      });
    });

    it('are one raid when they share a sheet', async () => {
      expect(await sundayThenMonday('Sunday12')).toEqual({
        reminded: true,
        saves: ['Group 1'],
        placed: 1,
      });
    });
  });

  describe('a week of 10-player nights', () => {
    beforeEach(() => {
      w.clock = new Date('2027-01-02T18:00:00.000Z');
    });
    const plan = (day: number, name: string) =>
      ok<{ id: string }>('POST', 'nights', {
        title: name,
        startTime: `2027-01-0${day + 1}T01:00:00.000Z`,
        raids: [{ typeId: 'barrow-deeps', name: 'Group 1' }],
      }).then((x) => x.id);
    const signUp = (id: string, name: string, spec = 'Fire', className = 'Mage') =>
      ok<NightView>('POST', `nights/${id}/signups`, { name, className, spec });
    const names = async (id: string, rosters: Rosters) => {
      const { signups } = await see(id);
      return Object.values(rosters.slots)
        .flat()
        .flatMap((x) => signups.find((p) => p.id === x?.id)?.name ?? []);
    };
    const save = async (id: string, rosters: Rosters) =>
      ok('PUT', `nights/${id}/rosters`, { version: (await see(id)).rostersVersion, rosters });

    /** Of each kind of name, 1 and 2 tank and 3 and 4 heal. */
    const signUpNumbered = (id: string, name: string, i: number) =>
      i <= 2
        ? signUp(id, name, 'Protection', 'Warrior')
        : i <= 4
          ? signUp(id, name, 'Holy', 'Priest')
          : signUp(id, name);

    /** Flex 1 to 6 can come on both nights and signed up first. */
    async function week() {
      const [sunday, monday] = [await plan(3, 'Sunday'), await plan(4, 'Monday')];
      for (let i = 1; i <= 6; i++) {
        await signUpNumbered(sunday, `Flex ${i}`, i);
        await signUpNumbered(monday, `Flex ${i}`, i);
      }
      for (let i = 1; i <= 8; i++) await signUpNumbered(sunday, `Only ${i}`, i);
      return { sunday, monday };
    }

    it('keeps spots for people who can only come that night', async () => {
      const { sunday, monday } = await week();
      const before = await see(monday);
      const split = await ok<Rosters>('POST', `nights/${sunday}/split`);
      const there = await names(sunday, split);
      expect(there.filter((n) => n.startsWith('Only'))).toHaveLength(8);
      expect(await see(monday)).toEqual(before);
      await save(sunday, split);
      const next = await names(monday, await ok<Rosters>('POST', `nights/${monday}/split`));
      expect(new Set([...there, ...next]).size).toBe(14);
      expect(there.length + next.length).toBe(14);
    });

    it('tells officers, and nobody else, who has another night', async () => {
      const { sunday, monday } = await week();
      await save(sunday, await ok<Rosters>('POST', `nights/${sunday}/split`));
      const { signups, officer } = await see(monday);
      const places = signups.map((p) => officer?.otherNights[p.id]?.map((n) => n.placed));
      expect(places).toHaveLength(6);
      expect(places.every((p) => p?.length === 1)).toBe(true);
      const raider = await call('GET', `nights/${monday}`, undefined, null);
      expect(JSON.stringify(raider.body)).not.toContain('otherNights');
    });

    it('puts people who missed last week first', async () => {
      const sunday = await plan(3, 'Sunday');
      for (let i = 1; i <= 11; i++) await signUpNumbered(sunday, `Early ${i}`, i);
      const first = await ok<Rosters>('POST', `nights/${sunday}/split`);
      await save(sunday, first);
      const inside = await names(sunday, first);
      const { signups } = await see(sunday);
      const left = signups.find((p) => !inside.includes(p.name));
      expect(left).toBeDefined();

      w.clock = new Date('2027-01-09T18:00:00.000Z');
      const { id: next } = await ok<{ id: string }>('POST', 'nights', {
        title: 'Next Sunday',
        startTime: '2027-01-11T01:00:00.000Z',
        raids: [{ typeId: 'barrow-deeps', name: 'Group 1' }],
      });
      for (const p of [...signups.filter((p) => p !== left), left]) {
        const { name, spec, className } = p as (typeof signups)[number];
        await signUp(next, name, spec ?? '', className ?? '');
      }
      const marked = await see(next);
      const id = marked.signups.find((p) => p.name === left?.name)?.id;
      expect(marked.officer?.missedLastWeek).toEqual([id]);
      const split = await ok<Rosters>('POST', `nights/${next}/split`);
      expect(await names(next, split)).toContain(left?.name);
      const raider = await call('GET', `nights/${next}`, undefined, null);
      expect(JSON.stringify(raider.body)).not.toMatch(/missed/i);
    });

    it('takes two healers, and a third one who can also play damage', async () => {
      const [sunday, monday] = [await plan(3, 'Sunday'), await plan(4, 'Monday')];
      for (let i = 1; i <= 4; i++) await signUp(sunday, `Healer ${i}`, 'Holy', 'Priest');
      await signUp(sunday, 'Only 1');
      await signUp(monday, 'Other 1');
      const healers = async () =>
        (await names(sunday, await ok<Rosters>('POST', `nights/${sunday}/split`))).filter((n) =>
          n.startsWith('Healer'),
        );
      expect(await healers()).toHaveLength(2);
      const last = (await see(sunday)).signups.find((p) => p.name === 'Healer 4')?.id;
      await ok('PUT', 'backups', { person: last, className: 'Priest', specs: ['Shadow'] });
      expect(await healers()).toHaveLength(3);
      expect(await healers()).toContain('Healer 4');
      const raider = await call('GET', `nights/${sunday}`, undefined, null);
      expect(JSON.stringify(raider.body)).not.toMatch(/damageToo|Shadow/);
    });

    it('says so when everyone fits on the other night', async () => {
      const [sunday, monday] = [await plan(3, 'Sunday'), await plan(4, 'Monday')];
      for (const id of [sunday, monday]) await signUp(id, 'Flex 1');
      expect(await names(sunday, await ok('POST', `nights/${sunday}/split`))).toEqual(['Flex 1']);
      const reply = await call('POST', `nights/${monday}/split`);
      expect(reply.status).toBe(400);
      expect(reply.body.error).toContain('another night this week: Sun Jan 3');
    });

    it('lets another character raid on another night, and ignores other weeks', async () => {
      const [sunday, monday] = [await plan(3, 'Sunday'), await plan(4, 'Monday')];
      const nextWeek = await plan(8, 'Friday');
      await signUp(sunday, 'Flex 1');
      await signUp(monday, 'Flex 1', 'Holy', 'Priest');
      await signUp(nextWeek, 'Flex 1');
      for (const id of [sunday, monday, nextWeek]) {
        const split = await ok<Rosters>('POST', `nights/${id}/split`);
        expect(await names(id, split)).toEqual(['Flex 1']);
      }
      expect((await see(nextWeek)).officer?.otherNights).toEqual({});
    });
  });

  it('takes someone from an earlier night, but nobody unknown or in two raids at once', async () => {
    const earlier = await newNight();
    const dora = { name: 'Dora', className: 'Mage', spec: 'Fire' };
    const added = await ok<NightView>('POST', `nights/${earlier}/signups`, dora);
    const doraId = added.signups.at(-1)?.id ?? '';
    const known = await ok<KnownPerson[]>('GET', 'people');
    expect(known.map((p) => p.name)).toEqual(['Aldo', 'Bree', 'Cato', 'Dora']);
    await ok('PUT', 'characters', { person: doraId, name: 'Dora Quill' });
    const named = await ok<KnownPerson[]>('GET', 'people');
    expect(named.map((p) => p.character)).toEqual([undefined, undefined, undefined, 'Dora Quill']);

    await newNightOn(7);
    const { id, aldo, bree, r1, r2 } = await locked();
    expect((await send(id, { [r1]: ['stranger'] })).status).toBe(400);
    expect((await send(id, { [r1]: [aldo], [r2]: [aldo] })).status).toBe(400);
    const done = await send(id, { [r1]: [aldo, bree, doraId] });
    expect(done.body.filledIn).toMatchObject([{ id: doraId, name: 'Dora', className: 'Mage' }]);
  });

  it('corrects a finished night and nothing else', async () => {
    const { id, aldo, bree, cato, r1 } = await locked();
    const before = (await send(id, { [r1]: [aldo, bree] })).body as NightView;
    w.sheet = csv([]);
    await newNight(); // Reads the same sheet again, now empty.
    const after = (await send(id, { [r1]: [aldo, cato] })).body as NightView;
    expect(await log()).toBe(
      'corrected who raided: added Cato to Raid 1; removed Bree from Raid 1',
    );
    expect(after).toMatchObject({
      sheets: before.sheets,
      rosters: before.rosters,
      night: { status: 'finished', raided: { [r1]: [aldo, cato] } },
    });
    const next = await see(await newNightOn(2));
    expect(next.saves.map((x) => x.id)).toEqual([aldo, cato]);
    const old = { version: before.nightVersion, raided: { [r1]: [aldo] } };
    expect((await call('POST', `nights/${id}/finish`, old)).status).toBe(409);
  });

  it('is only for officers', async () => {
    const { id, aldo, cato, r1 } = await locked();
    const plain = JSON.stringify((await call('GET', `nights/${id}`, undefined, null)).body.night);
    await send(id, { [r1]: [aldo, cato] });
    for (const [method, path] of [
      ['GET', `nights/${id}`],
      ['POST', `nights/${id}/refresh`],
    ] as const) {
      const { body } = await call(method, path, undefined, null);
      expect(JSON.stringify(body.night)).toBe(plain.replace('"locked"', '"finished"'));
      expect(body).not.toHaveProperty('filledIn');
      expect(body.officer).toBeNull();
    }
    for (const path of ['attendance', 'people']) {
      expect((await call('GET', path, undefined, null)).status).toBe(401);
    }
  });

  it('names nights that started and are not finished', async () => {
    const id = await newNight();
    const unfinished = async () =>
      (await ok<AttendanceView>('GET', 'attendance')).unfinished.map((n) => n.id);
    w.clock = new Date('2027-01-05T00:00:00.000Z');
    expect(await unfinished()).toEqual([]);
    w.clock = new Date('2027-01-07T00:00:00.000Z');
    expect(await unfinished()).toEqual([id]);
  });
});

describe('mains and alts', () => {
  it('stops one player from being in two places at once', async () => {
    const id = await newNight();
    const { signups, night } = await see(id);
    const main = signups[0]?.id ?? '';
    const alt = { name: 'Aldoalt', className: 'Mage', spec: 'Fire', altOf: main };
    const added = (await ok<NightView>('POST', `nights/${id}/signups`, alt)).signups.at(-1);
    expect(added).toMatchObject({ alt: true, altOf: main });
    expect((await call('POST', `nights/${id}/signups`, alt)).status).toBe(400);
    const [r1 = '', r2 = ''] = night.raids.map((r) => r.id);
    const slots = {
      [r1]: [{ id: main, pinned: false }],
      [r2]: [{ id: added?.id, pinned: false }],
    };
    const reply = await call('PUT', `nights/${id}/rosters`, {
      version: null,
      rosters: { slots, benched: [] },
    });
    expect(reply.body.error).toContain('two places at the same time');
  });

  it('keeps a spec correction when someone is marked as an alt', async () => {
    const id = await newNight();
    const path = `nights/${id}/signups/${(await see(id)).signups[2]?.id}`;
    await ok('PATCH', path, { className: 'Priest', spec: 'Holy' });
    const view = await ok<NightView>('PATCH', path, { alt: true });
    expect(view.signups[2]).toMatchObject({ spec: 'Holy', role: 'healer', alt: true });
  });

  it('goes back to the signup, also when it changed since', async () => {
    const id = await newNight();
    const path = `nights/${id}/signups/${(await see(id)).signups[0]?.id}`;
    await ok('PATCH', path, { alt: true });
    const switched = await ok<NightView>('PATCH', path, { className: 'Warrior', spec: 'Arms' });
    const aldo = switched.signups[0]?.id ?? '';
    expect(switched.officer?.signedUpAs).toEqual({
      [aldo]: { className: 'Warrior', spec: 'Protection', role: 'tank' },
    });
    w.event = eventJson([{ n: 1, name: 'Aldo', spec: 'Fury' }]);
    later(61);
    expect((await ok<NightView>('POST', `nights/${id}/refresh`)).signups[0]?.spec).toBe('Arms');
    const back = await ok<NightView>('PATCH', path, { original: true });
    expect(back.signups[0]).toMatchObject({ spec: 'Fury', role: 'melee', alt: true });
    expect(back.officer?.signedUpAs).toEqual({});
  });

  it('is not flagged as a change when an officer makes it after locking', async () => {
    const id = await newNight();
    const { nightVersion, signups } = await see(id);
    await ok('PATCH', `nights/${id}`, { version: nightVersion, status: 'locked' });
    const path = `nights/${id}/signups/${signups[1]?.id}`;
    const switched = await ok<NightView>('PATCH', path, {
      className: 'Paladin',
      spec: 'Protection',
    });
    expect(switched.signups[1]?.role).toBe('tank');
    expect(switched.flags).toEqual([]);
    expect((await ok<NightView>('PATCH', path, { original: true })).flags).toEqual([]);
  });
});

describe('the Google Sheet', () => {
  const LINK = `https://docs.google.com/spreadsheets/d/${'made-up-id'.repeat(4)}/edit#gid=0`;

  async function connect(googleLink = LINK) {
    const { version } = await ok<SettingsView>('GET', 'settings');
    return call('PATCH', 'settings', { version, googleLink });
  }

  async function saved() {
    const id = await newNight();
    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    await ok('PUT', `nights/${id}/rosters`, { version: null, rosters });
    return id;
  }

  async function lock(id: string) {
    const { nightVersion } = await see(id);
    return ok<NightView>('PATCH', `nights/${id}`, { version: nightVersion, status: 'locked' });
  }

  it('shows the rosters when a night is locked, and who raided when it is finished', async () => {
    expect((await connect()).status).toBe(200);
    const id = await saved();
    const locked = await lock(id);
    expect(locked.officer?.google).toMatchObject({ error: null });
    expect(w.tabs.get(id)?.title).toBe('2027-01-05 Test Hyjal');
    const rows = w.tabs.get(id)?.rows ?? [];
    expect(rows).toHaveLength(4);
    const aldo = rows.find((r) => r.includes('Aldo'));
    expect(aldo).toEqual([
      'Raid 1',
      1,
      1,
      'Aldo',
      'Aldotank',
      'Warrior',
      'Protection',
      'tank',
      'going',
      '',
      'Test Blade',
      locked.signups.find((x) => x.name === 'Aldo')?.id,
    ]);

    const raid = locked.night.raids[0]?.id ?? '';
    const raided = { [raid]: [locked.signups[0]?.id] };
    await ok('POST', `nights/${id}/finish`, { version: locked.nightVersion, raided });
    const came = (w.tabs.get(id)?.rows ?? []).slice(1).map((r) => [r[3], r[9]]);
    expect(Object.fromEntries(came)).toEqual({ Aldo: 'yes', Bree: 'no', Cato: 'no' });

    const other = locked.night.raids[1]?.id ?? '';
    const cato = locked.signups.find((x) => x.name === 'Cato')?.id;
    const { nightVersion: version } = await see(id);
    const fixed = { ...raided, [other]: [cato] };
    await ok('POST', `nights/${id}/finish`, { version, raided: fixed });
    const filled = (w.tabs.get(id)?.rows ?? []).find((r) => r[1] === 'Filled in');
    expect(filled?.slice(0, 4)).toEqual(['Raid 2', 'Filled in', '', 'Cato']);
  });

  const names = (id: string) => (w.tabs.get(id)?.rows ?? []).slice(1).map((r) => r[3]);

  it('follows an open night, and is only written when something changed', async () => {
    await connect();
    const id = await newNight();
    expect(names(id)).toEqual(['Aldo', 'Bree', 'Cato']);
    expect(w.tabs.get(id)?.rows[1]?.[0]).toBe('Not in a raid');

    const rosters = await ok<Rosters>('POST', `nights/${id}/split`);
    const { rostersVersion } = await ok<NightView>('PUT', `nights/${id}/rosters`, {
      version: null,
      rosters,
    });
    expect(w.tabs.get(id)?.rows[1]?.[0]).toBe('Raid 1');

    w.tabs.clear();
    w.clock = new Date(w.clock.getTime() + 61_000);
    await ok('POST', `nights/${id}/refresh`);
    expect(w.tabs.size).toBe(0);

    const added = { name: 'Dora', className: 'Mage', spec: 'Fire' };
    const next = await ok<NightView>('POST', `nights/${id}/signups`, added);
    expect(names(id)).toContain('Dora');
    // Writing the tab must not make an officer's unsaved rosters look out of date.
    expect(next.rostersVersion).toBe(rostersVersion);
  });

  it('never ends on an older version when two changes meet', async () => {
    await connect();
    const id = await newNight();
    const google = w.services.google;
    if (!google) throw new Error('Google is missing');
    const write = google.writeTab;
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    let started = () => {};
    const writing = new Promise<void>((done) => {
      started = done;
    });
    google.writeTab = async (...args) => {
      google.writeTab = write;
      started();
      await held;
      return write(...args);
    };
    const mage = { className: 'Mage', spec: 'Fire' };
    const first = ok('POST', `nights/${id}/signups`, { name: 'Dora', ...mage });
    await writing;
    await ok('POST', `nights/${id}/signups`, { name: 'Egon', ...mage });
    expect(names(id)).not.toContain('Egon');
    release();
    await first;
    expect(names(id)).toEqual(expect.arrayContaining(['Dora', 'Egon']));
  });

  it('follows the coming nights without an open page', async () => {
    await connect();
    w.clock = new Date('2027-01-05T12:00:00Z');
    const id = await newNight();
    w.tabs.clear();
    w.event = eventJson([{ n: 9, name: 'Zara' }]);
    w.clock = new Date(w.clock.getTime() + 61_000);
    w.services.scheduleKey = 'check';
    const run = { method: 'POST', path: 'schedule/run', key: null, body: {} };
    expect((await handle(w.services, { ...run, scheduleKey: 'check' })).status).toBe(200);
    expect(names(id)).toEqual(['Zara']);
    w.clock = new Date('2027-01-07T12:00:00Z');
    w.event = eventJson([]);
    await handle(w.services, { ...run, scheduleKey: 'check' });
    expect(names(id)).toEqual(['Zara']);
  });

  it('never stops a night from being locked', async () => {
    await connect();
    const id = await saved();
    w.down = true;
    const locked = await lock(id);
    expect(locked.night.status).toBe('locked');
    expect(locked.officer?.google).toMatchObject({
      error: 'Google did not answer',
    });
    w.down = false;
    const again = await ok<NightView>('POST', `nights/${id}/google-sheet`, {});
    expect(again.officer?.google?.error).toBeNull();
    expect(w.tabs.has(id)).toBe(true);
  });

  describe('notes', () => {
    let id = '';
    let aldo = '';
    const inSheet = () => w.tabs.get(id)?.notes ?? {};
    const onSite = async () => (await see(id)).officer?.notes[aldo];
    const write = (text: string) => ok('PUT', `nights/${id}/notes/${aldo}`, { text });
    const refresh = async () => {
      w.clock = new Date(w.clock.getTime() + 61_000);
      await ok('POST', `nights/${id}/refresh`);
    };
    beforeEach(async () => {
      await connect();
      id = await newNight();
      aldo = (await see(id)).signups.find((x) => x.name === 'Aldo')?.id ?? '';
    });

    it('go both ways, and the last change wins', async () => {
      inSheet()[aldo] = 'typed in the sheet';
      await refresh();
      expect(await onSite()).toBe('typed in the sheet');
      await write('changed on the page');
      expect(inSheet()[aldo]).toBe('changed on the page');
      inSheet()[aldo] = '';
      await refresh();
      expect(await onSite()).toBeUndefined();
    });

    it('are both kept when each side changed', async () => {
      await write('first');
      w.down = true;
      await write('from the page');
      w.down = false;
      inSheet()[aldo] = 'from the sheet';
      await refresh();
      expect(await onSite()).toBe('from the sheet | from the page');
      expect(inSheet()[aldo]).toBe('from the sheet | from the page');
      await refresh();
      expect(await onSite()).toBe('from the sheet | from the page');
    });

    it('stay when their tab is deleted', async () => {
      await write('keep me');
      w.tabs.clear();
      await ok('POST', `nights/${id}/google-sheet`, {});
      expect(inSheet()[aldo]).toBe('keep me');
    });

    it('are never sent to raiders', async () => {
      await write('private words');
      const { body } = await call('GET', `nights/${id}`, undefined, null);
      expect(JSON.stringify(body)).not.toContain('private words');
      const refreshed = await call('POST', `nights/${id}/refresh`, {}, null);
      expect(JSON.stringify(refreshed.body)).not.toContain('private words');
    });
  });

  it('is only shown to officers', async () => {
    await connect();
    const id = await saved();
    const reply = await call('GET', `nights/${id}`, undefined, null);
    expect(JSON.stringify(reply.body)).not.toContain('docs.google.com');
  });

  it('is checked before it is saved', async () => {
    expect((await connect('https://example.com/spreadsheets')).status).toBe(400);
    w.down = true;
    expect((await connect()).status).toBe(502);
    w.down = false;
    expect((await ok<SettingsView>('GET', 'settings')).google.link).toBeNull();
    w.services.google = null;
    expect((await connect()).body.error).toContain('Google key');
  });
});
