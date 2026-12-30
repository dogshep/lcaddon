import type { LootRuleOptions, NightView } from '@raid/shared';
import { nightText } from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../src/router.ts';
import { withLootLine } from '../src/setup/loot-line.ts';
import { FakeRaidHelper } from './fake-raid-helper.ts';
import { csv, EVENT, eventJson, KEY, SERVER, type World, world } from './samples.ts';

const START = '2027-01-06T01:00:00.000Z';
const HYJAL = [
  { typeId: 'hyjal-summit', name: 'Raid 1' },
  { typeId: 'hyjal-summit', name: 'Raid 2' },
];
const PEOPLE = [
  { n: 1, name: 'Aldo' },
  { n: 2, name: 'Bree' },
];

let w: World;
let raidHelper: FakeRaidHelper;
/** What each change of the roster post in Discord said. */
let updates: string[];

async function call(method: string, path: string, body: unknown = {}, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
const see = async (id: string, key: string | null = KEY) =>
  (await call('GET', `nights/${id}`, {}, key)).body as NightView;
const options = async (id: string) =>
  (await call('GET', `nights/${id}/loot-rule`)).body as LootRuleOptions;
async function post(patch = {}) {
  const { status, body } = await call('POST', 'nights/post', {
    title: 'Hyjal Summit',
    startTime: START,
    text: 'Bring potions',
    raids: HYJAL,
    sheet: { kind: 'new', reserveLimit: 2, discordLogin: false },
    ...patch,
  });
  expect(status).toBe(200);
  return body.id as string;
}
const none = { sheet: { kind: 'none' } };
async function turn(id: string, rule: 'ms-os' | 'reserves', sheet?: object) {
  const { nightVersion } = await see(id);
  return call('PUT', `nights/${id}/loot-rule`, { version: nightVersion, rule, sheet });
}
const text = (n = 0) => raidHelper.posted[n]?.description;
const sheetsOf = async (id: string) => (await see(id)).night.raids.map((r) => r.sheetId);
const newSheet = { kind: 'new', reserveLimit: 3, discordLogin: false };

beforeEach(async () => {
  w = world(
    [],
    csv([
      { n: 1, name: 'Aldo Tankard' },
      { n: 2, name: 'Bree Holy' },
    ]),
  );
  raidHelper = new FakeRaidHelper();
  updates = [];
  w.services.raidHelper = raidHelper.call;
  w.services.discord = {
    id: '720000000000000001',
    call: async (method, _path, body) => {
      if (method === 'PATCH') updates.push((body as { content: string }).content);
      return {
        status: 200,
        text: JSON.stringify({ id: EVENT, channel_id: EVENT, guild_id: SERVER }),
      };
    },
  };
  await call('POST', 'settings/discord', {
    eventLink: `https://raid-helper.xyz/event/${EVENT}`,
    channelLink: `https://discord.com/channels/${SERVER}/710000000000000001`,
    siteUrl: 'https://raids.example',
  });
  // Anyone can read a posted signup, with what the last change made of it.
  const get = w.services.get;
  w.services.get = async (url) => {
    const made = raidHelper.posted.find((e) => url.endsWith(`/events/${e.id}`));
    const page = await get(url);
    return made ? JSON.stringify({ ...JSON.parse(eventJson(PEOPLE)), ...made }) : page;
  };
});

describe('to MS > OS', () => {
  it('changes only the loot line of the signup and keeps the sheet for later', async () => {
    const id = await post();
    const { status, body } = await turn(id, 'ms-os');
    expect(status).toBe(200);
    expect(text()).toBe(
      `Bring potions\nLoot: MS > OS\nSee the raids: https://raids.example/night/${id}`,
    );
    expect(raidHelper.edits).toEqual([{ description: text() }]);
    expect(body.night.msOs).toBe(true);
    expect(body.night.signupBehind).toBeUndefined();
    expect(body.sheets).toEqual([]);
    expect(body.signups).toHaveLength(2);
    expect((await turn(id, 'ms-os')).status).toBe(400);
  });

  it('leaves the other night on a shared sheet alone, and a later one can still share it', async () => {
    const tuesday = await post();
    const thursday = await post({
      startTime: '2027-01-08T01:00:00.000Z',
      sheet: { kind: 'night', nightId: tuesday },
    });
    await turn(tuesday, 'ms-os');
    expect(await sheetsOf(thursday)).toEqual(['Sheet0', 'Sheet0']);
    expect(text(1)).toContain('Reserve your loot: https://softres.it/raid/Sheet0');
    const again = await post({ title: 'More', sheet: { kind: 'night', nightId: tuesday } });
    expect(await sheetsOf(again)).toEqual(['Sheet0', 'Sheet0']);
  });

  it('updates the roster post, and the addon keeps the names but no reserves', async () => {
    const id = await post();
    const before = await see(id);
    const slots = before.signups.map((p) => ({ id: p.id, pinned: false }));
    await call('PUT', `nights/${id}/rosters`, {
      version: null,
      rosters: { slots: { [before.night.raids[0]?.id ?? '']: slots }, benched: [] },
    });
    const { nightVersion, rostersVersion } = await see(id);
    const posted = { nightVersion, rostersVersion, siteUrl: 'https://raids.example' };
    expect((await call('POST', `nights/${id}/rosters/post`, posted)).status).toBe(200);
    await turn(id, 'ms-os');
    expect(updates).toHaveLength(1);
    expect(updates[0]).toContain('Loot: MS > OS');
    expect(updates[0]).not.toContain('softres.it');
    const after = await see(id);
    expect(after.officer?.discordPost.sent?.changed).toBe(false);
    const copy = nightText(after, after.characters, w.clock);
    expect(copy).toContain(';Aldo Tankard;');
    expect(copy).not.toMatch(/^res;/m);
  });

  it('works while locked, but not when finished or out of date', async () => {
    const id = await post();
    const lock = async () =>
      call('PATCH', `nights/${id}`, { version: (await see(id)).nightVersion, status: 'locked' });
    const old = (await see(id)).nightVersion;
    await lock();
    const late = await call('PUT', `nights/${id}/loot-rule`, { version: old, rule: 'ms-os' });
    expect(late.status).toBe(409);
    expect((await turn(id, 'ms-os')).body.night).toMatchObject({ status: 'locked', msOs: true });
    const { nightVersion } = await see(id);
    await call('POST', `nights/${id}/finish`, { version: nightVersion, raided: {} });
    expect((await turn(id, 'reserves')).status).toBe(400);
  });

  it('keeps the rule when Raid-Helper fails, and can tell the signup later', async () => {
    const id = await post();
    raidHelper.mode = 'down';
    expect((await turn(id, 'ms-os')).body.night).toMatchObject({ msOs: true, signupBehind: true });
    expect(text()).toContain('Reserve your loot');
    expect((await call('POST', `nights/${id}/loot-rule/signup`)).status).toBe(502);
    raidHelper.mode = 'fine';
    const { body } = await call('POST', `nights/${id}/loot-rule/signup`);
    expect(body.night.signupBehind).toBeUndefined();
    expect(text()).toContain('Loot: MS > OS');
  });

  it('never touches a signup it did not post', async () => {
    const { body } = await call('POST', 'nights', {
      eventLink: EVENT,
      raids: HYJAL.map((r) => ({ ...r, sheetLink: 'Ab12Cd34' })),
    });
    expect((await options(body.id)).signup).toBe('other');
    const { night } = (await turn(body.id, 'ms-os')).body as NightView;
    expect(night.signupBehind).toBeUndefined();
    expect(raidHelper.edits).toEqual([]);
  });

  it('survives a change to the raids', async () => {
    const id = await post();
    await turn(id, 'ms-os');
    const { night, nightVersion } = await see(id);
    const raids = night.raids.map(({ id: raid, typeId, name }) => ({ id: raid, typeId, name }));
    const renamed = raids.map((r) => ({ ...r, name: `New ${r.name}` }));
    await call('PATCH', `nights/${id}`, { version: nightVersion, raids: renamed });
    expect((await see(id)).night.msOs).toBe(true);
    await turn(id, 'reserves');
    expect(await sheetsOf(id)).toEqual(['Sheet0', 'Sheet0']);
  });
});

describe('to soft reserves', () => {
  it('goes back to the old sheet without making another', async () => {
    const id = await post();
    await turn(id, 'ms-os');
    const { body } = await turn(id, 'reserves');
    expect(body.night.msOs).toBeUndefined();
    expect(body.sheets[0].reserves).toHaveLength(2);
    expect(text()).toContain('Reserve your loot: https://softres.it/raid/Sheet0');
    expect(raidHelper.edits.some((e) => 'softres' in e)).toBe(false);
  });

  it('makes a sheet for a night posted without one', async () => {
    const id = await post(none);
    expect(text()).toContain('Loot: MS > OS');
    expect((await see(id)).night.msOs).toBe(true);
    expect(await options(id)).toEqual({ signup: 'planner', canMakeSheet: true, nights: [] });
    expect((await turn(id, 'reserves')).status).toBe(400);
    expect((await turn(id, 'reserves', newSheet)).status).toBe(200);
    expect(raidHelper.edits[0]).toMatchObject({
      softres: { instance: 'hyjalsummit', faction: 'Horde', resLimitPerCharacter: 3 },
    });
    expect(await sheetsOf(id)).toEqual(['New001', 'New001']);
    expect(text()).toContain('Reserve your loot: https://softres.it/raid/New001');
    expect(text()).not.toContain('MS > OS');
  });

  it('never makes two sheets when an answer is lost', async () => {
    const id = await post(none);
    raidHelper.mode = 'lost reply';
    // Reading the signup again finds the sheet only after a moment.
    const get = w.services.get;
    w.services.get = async (url) => (await get(url)).replace(/"softresId":"\w+"/, '"x":1');
    expect((await turn(id, 'reserves', newSheet)).status).toBe(502);
    raidHelper.mode = 'fine';
    expect((await turn(id, 'reserves', newSheet)).status).toBe(400);
    w.services.get = get;
    w.clock = new Date(w.clock.getTime() + 61_000);
    expect((await turn(id, 'reserves', newSheet)).status).toBe(200);
    expect(raidHelper.edits.filter((e) => 'softres' in e)).toHaveLength(1);
    expect(await sheetsOf(id)).toEqual(['New001', 'New001']);
  });

  it('changes nothing when the sheet is refused, and takes a link instead', async () => {
    const id = await post(none);
    raidHelper.mode = 'refuses';
    expect((await turn(id, 'reserves', newSheet)).status).toBe(502);
    expect((await see(id)).night.msOs).toBe(true);
    raidHelper.mode = 'fine';
    const links = { 'hyjal-summit': 'https://softres.it/raid/Ab12Cd34' };
    expect((await turn(id, 'reserves', { kind: 'links', links })).status).toBe(200);
    expect(await sheetsOf(id)).toEqual(['Ab12Cd34', 'Ab12Cd34']);
  });

  it('can use another night’s sheet that week', async () => {
    const tuesday = await post();
    const id = await post({ ...none, startTime: '2027-01-08T01:00:00.000Z' });
    const { nights } = await options(id);
    expect(nights.map((n) => n.id)).toEqual([tuesday]);
    await turn(id, 'reserves', { kind: 'night', nightId: tuesday });
    expect(await sheetsOf(id)).toEqual(['Sheet0', 'Sheet0']);
  });

  it('names each sheet when a night has two kinds of raid', async () => {
    const mixed = [
      { typeId: 'hyjal-summit', name: 'Raid 1' },
      { typeId: 'onyxias-lair', name: 'Onyxia' },
    ];
    const id = await post({ ...none, raids: mixed });
    expect((await options(id)).canMakeSheet).toBe(false);
    const links = { 'hyjal-summit': 'Ab12Cd34', 'onyxias-lair': 'Ef56Gh78' };
    await turn(id, 'reserves', { kind: 'links', links });
    expect(text()).toContain(
      'Reserve your loot: https://softres.it/raid/Ab12Cd34 (Raid 1), https://softres.it/raid/Ef56Gh78 (Onyxia)',
    );
  });
});

it('adds a loot line where there is none, and leaves the officer’s own words', async () => {
  const id = await post(none);
  const { night } = await see(id);
  const link = `See the raids: https://raids.example/night/${id}`;
  expect(withLootLine(`Loot: ask Dana\n${link}`, night)).toBe(
    `Loot: ask Dana\nLoot: MS > OS\n${link}`,
  );
});
