import type { ActivityView, NightView, SettingsView } from '@raid/shared';
import { expect, it } from 'vitest';
import { REMINDER_ROLE, sampleDiscordBot, sampleWarcraftLogs } from '../src/dev/sample.ts';
import { CHANGES, handle } from '../src/router.ts';
import { csv, EVENT, KEY, SERVER, world } from './samples.ts';

const NOT_CHANGES = ['nights/x/refresh', 'nights/x/split', 'schedule/run'];

it('has an entry for every call that changes something', async () => {
  const w = world([{ n: 1, name: 'Aldo', spec: 'Protection' }], csv([{ n: 2, name: 'Bree Holy' }]));
  w.services.raidHelper = async (method) =>
    method === 'GET'
      ? { status: 200, text: '{"postedEvents":[]}' }
      : {
          status: 200,
          text: JSON.stringify({ status: 'success', event: { id: EVENT, softresId: 'Ab12Cd34' } }),
        };
  w.services.discord = {
    id: '720000000000000001',
    call: async () => ({
      status: 200,
      text: JSON.stringify({ id: EVENT, channel_id: EVENT, guild_id: SERVER }),
    }),
  };
  w.services.warcraftLogs = sampleWarcraftLogs;
  w.services.discordBot = sampleDiscordBot();
  const missing = new Set(CHANGES);
  for (const path of NOT_CHANGES) {
    for (const route of CHANGES) if (route.path.test(path)) missing.delete(route);
  }

  const call = async (method: string, path: string, body: unknown = {}) => {
    w.clock = new Date(w.clock.getTime() + 1);
    const reply = await handle(w.services, { method, path, key: KEY, body });
    expect([path, reply]).toMatchObject([path, { status: 200 }]);
    return JSON.parse(JSON.stringify(reply.body));
  };
  const newest = async () => ((await call('GET', 'activity')) as ActivityView).entries[0]?.id;
  /** Makes a change and checks that it left an entry. */
  const change = async (method: string, path: string, body?: unknown) => {
    const before = await newest();
    const reply = await call(method, path, body);
    expect([method, path, (await newest()) === before]).toEqual([method, path, false]);
    for (const r of CHANGES) if (r.method === method && r.path.test(path)) missing.delete(r);
    return reply;
  };

  await change('POST', 'settings/discord', {
    eventLink: EVENT,
    channelLink: `https://discord.com/channels/${SERVER}/710000000000000001`,
    siteUrl: 'https://example.com',
  });
  await change('PUT', 'reminder', { roleId: REMINDER_ROLE, on: true });
  const settings: SettingsView = await call('GET', 'settings');
  await change('PATCH', 'settings', {
    version: settings.version,
    googleLink: `https://docs.google.com/spreadsheets/d/${'made-up-id'.repeat(4)}/edit`,
  });

  await change('PUT', 'trophies', {
    version: null,
    trophies: [
      { game: 'sod', title: 'Example raid', result: '45:06', detail: null, month: null, url: null },
    ],
  });

  await change('POST', 'loot', { typeId: 'onyxias-lair', date: '2027-01-04' });

  const raids = [{ typeId: 'hyjal-summit', name: 'Raid 1' }];
  await change('POST', 'nights/post', {
    title: 'Hyjal',
    startTime: '2027-01-08T01:00:00.000Z',
    raids,
    sheet: { kind: 'none' },
  });
  const { id } = await change('POST', 'nights', { eventLink: EVENT, raids });
  await change('POST', `nights/${id}/signups`, { name: 'Bo', className: 'Mage', spec: 'Fire' });
  const view: NightView = await call('GET', `nights/${id}`);
  const person = view.signups[0]?.id ?? '';
  await change('PATCH', `nights/${id}/signups/${person}`, { alt: true });
  await change('PUT', `nights/${id}/notes/${person}`, { text: 'Brings flasks' });
  await change('PUT', 'matches', { person, character: 'Aldotank' });
  await change('PUT', 'characters', { person, name: 'Aldo Tankard' });
  await change('PUT', 'backups', { person, className: 'Warrior', specs: ['Protection'] });
  await change('PUT', 'anchors', { person, anchor: true });
  await change('PUT', `nights/${id}/unlisted`, { person, listed: false });
  await change('POST', 'sheets/Ab12Cd34/paste', { csv: w.sheet });
  const elsewhere = await change('POST', 'nights', {
    startTime: '2027-01-08T01:00:00.000Z',
    raids: [{ typeId: 'hyjal-summit', name: 'Raid 1', sheetLink: 'Ab12Cd34' }],
  });
  await change('POST', `nights/${elsewhere.id}/signups/reserves`);
  await change('PUT', `nights/${id}/rosters`, {
    version: null,
    rosters: {
      slots: { [view.night.raids[0]?.id ?? '']: [{ id: person, pinned: false }] },
      benched: [],
    },
  });
  const job = {
    id: 'sheep',
    boss: '',
    name: 'Sheep',
    need: 'sheep',
    prefer: null,
    count: 1,
    inOrder: false,
    mark: 'Moon',
    tip: '',
  };
  await change('PUT', 'jobs/hyjal-summit', { version: null, on: true, jobs: [job] });
  await change('PUT', `nights/${id}/jobs`, {
    raidId: view.night.raids[0]?.id,
    version: 0,
    jobs: [job],
    people: { sheep: [person] },
  });
  const { nightVersion, rostersVersion, jobs }: NightView = await call('GET', `nights/${id}`);
  await change('POST', `nights/${id}/rosters/post`, {
    nightVersion,
    rostersVersion,
    jobs: Object.fromEntries(Object.entries(jobs).map(([raid, saved]) => [raid, saved.version])),
    siteUrl: 'https://example.com',
  });
  await change('POST', `nights/${id}/google-sheet`);
  // The first try can't change the signup, so there is something to try again.
  const raidHelper = w.services.raidHelper;
  w.services.raidHelper = null;
  w.event = JSON.stringify({ ...JSON.parse(w.event), description: `See /night/${id}` });
  const { nightVersion: version }: NightView = await call('GET', `nights/${id}`);
  await change('PUT', `nights/${id}/loot-rule`, { version, rule: 'ms-os' });
  w.services.raidHelper = raidHelper;
  await change('POST', `nights/${id}/loot-rule/signup`);
  const locked: NightView = await change('PATCH', `nights/${id}`, {
    version: (await call('GET', `nights/${id}`)).nightVersion,
    status: 'locked',
  });
  await change('POST', `nights/${id}/finish`, { version: locked.nightVersion, raided: {} });
  await change('POST', `nights/${id}/vods`, {
    link: 'https://youtu.be/aB3dE5gH7jK',
    person: null,
    name: 'Bo',
  });
  await change('DELETE', `nights/${id}/vods/aB3dE5gH7jK`);
  await change('PUT', `nights/${id}/excuses`, { person, excused: true });
  await change('PUT', `nights/${id}/loot`, { version: null, awards: [] });
  await change('PUT', `consumes/${id}`, {
    version: null,
    links: ['https://forever.warcraftlogs.com/reports/aB3dE5gH7jK9mN1p'],
    picked: {},
    again: false,
    otherDay: true,
  });
  const own = await change('POST', 'consumes', {
    link: 'https://forever.warcraftlogs.com/reports/aB3dE5gH7jK9mN1p',
  });
  await change('DELETE', `consumes/${own.id}`);
  const again = await change('POST', 'consumes', {
    link: 'https://forever.warcraftlogs.com/reports/aB3dE5gH7jK9mN1p',
  });
  await change('POST', `consumes/${again.id}/move`, { nightId: id });
  await change('DELETE', `nights/${id}`);

  await change('PUT', 'schedule/raids/weekly', {
    version: null,
    title: 'Barrow Deeps',
    typeId: 'barrow-deeps',
    raidCount: 1,
    weekday: 0,
    time: '20:00',
    opensWeekday: 5,
    opensTime: '18:00',
    text: '',
    reserveLimit: 2,
    discordLogin: false,
    channelLink: null,
    on: false,
  });
  await change('POST', 'schedule/raids/weekly/dates/2027-01-10', { action: 'skip' });
  await change('DELETE', 'schedule/raids/weekly');
  await change('PUT', 'schedule/ping', {
    version: (await call('GET', 'schedule')).version,
    ping: 'Made-up Raiders',
  });

  const { key } = await change('POST', 'officers', { name: 'Dana' });
  const { officers } = await call('GET', 'officers');
  await change('POST', 'officers', { name: 'Eli' });
  await change('POST', `officers/${officers[0].id}/replace`);
  await change('DELETE', `officers/${officers[0].id}`);
  expect(
    (await handle(w.services, { method: 'GET', path: 'officers', key, body: {} })).status,
  ).toBe(401);
  await change('POST', 'reviewers', { name: 'Rhea' });
  const { reviewers } = await call('GET', 'officers');
  await change('POST', `reviewers/${reviewers[0].id}/replace`);
  await change('DELETE', `reviewers/${reviewers[0].id}`);
  await change('PUT', 'discord-names/m0123456789abcde', { outside: true });
  // This one has its own test, because the shared link cannot turn itself off.
  for (const r of CHANGES) if (r.path.test('officers/shared-off')) missing.delete(r);

  expect([...missing].map((r) => `${r.method} ${r.path.source}`)).toEqual([]);
});
