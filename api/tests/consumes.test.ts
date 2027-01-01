import type {
  ActivityView,
  ConsumeNight,
  ConsumeNights,
  FoundFight,
  FoundLog,
  FoundRaider,
  SavedLogs,
} from '@raid/shared';
import { checkConsumes, combatLogReader, spellOf } from '@raid/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { sampleFile } from '../../shared/tests/sample-log.ts';
import { sampleWarcraftLogs } from '../src/dev/sample.ts';
import { handle } from '../src/router.ts';
import { csv, EVENT, KEY, type World, world } from './samples.ts';

const LINK = 'https://forever.warcraftlogs.com/reports/aB3dE5gH7jK9mN1p';
const OTHER = 'https://www.warcraftlogs.com/reports/zY8xW6vU4tS2rQ0p?fight=3';

let w: World;
let id: string;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  w.clock = new Date(w.clock.getTime() + 1);
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}
const night = async () => (await call('GET', `consumes/${id}`)).body as ConsumeNight;
const save = async (links: string[], more: object = {}) =>
  call('PUT', `consumes/${id}`, {
    version: (await night()).officer?.version ?? null,
    links,
    picked: {},
    again: false,
    otherDay: false,
    ...more,
  });
const saved = async (links: string[], more: object = {}) => {
  const reply = await save(links, more);
  expect(reply).toMatchObject({ status: 200, body: { night: {} } });
  return (reply.body as Extract<SavedLogs, { night: unknown }>).night;
};
const newest = async () => ((await call('GET', 'activity')).body as ActivityView).entries[0]?.text;
const forRaiders = async () =>
  (await call('GET', 'consumes', undefined, null)).body as ConsumeNights;

beforeEach(async () => {
  w = world([{ n: 1, name: 'Aldo', spec: 'Protection' }], csv([{ n: 1, name: 'Aldo Tankard' }]));
  w.services.warcraftLogs = sampleWarcraftLogs;
  const raids = [
    { typeId: 'hyjal-summit', name: 'Raid 1', sheetLink: 'https://softres.it/raid/Ab12Cd34' },
  ];
  id = (await call('POST', 'nights', { eventLink: EVENT, raids })).body.id;
});

it('reads a report, and everyone can see the results without the links', async () => {
  const officers = await saved([LINK]);
  expect(officers.officer?.links).toEqual([LINK]);
  const report = checkConsumes(officers, false);
  expect(report).toMatchObject({ bosses: 3, wipes: 2 });
  expect(report.required[0]).toMatchObject({
    name: 'Flask',
    wants: [
      {
        items: ['Flask of Distilled Wisdom', 'Flask of Natural Aggression'],
        people: [{ name: 'Iris', bosses: 2 }],
      },
      { items: ['Flask of Natural Aggression'], people: [{ name: 'Mona', bosses: 3 }] },
    ],
  });

  const { nights } = await forRaiders();
  expect(nights).toMatchObject([{ title: 'Test Hyjal', reports: 1 }]);
  const open = await call('GET', `consumes/${nights[0]?.id}`, undefined, null);
  expect(open.body).toMatchObject({
    officer: null,
    logs: [{ raiders: officers.logs[0]?.raiders }],
  });
  // The night's page and the report are for officers to share.
  for (const text of [JSON.stringify(nights), JSON.stringify(open.body)]) {
    expect(text).not.toContain(id);
    expect(text).not.toContain('aB3dE5gH7jK9mN1p');
  }
  expect((await call('GET', `consumes/${id}`, undefined, null)).status).toBe(404);
});

it('gives reviewers the report links, and nothing else that anyone lacks', async () => {
  await saved([LINK]);
  const { key } = (await call('POST', 'reviewers', { name: 'Rhea' })).body as { key: string };
  const listed = (await call('GET', 'consumes', undefined, key)).body as ConsumeNights;
  expect(listed).toEqual(await forRaiders());
  const path = `consumes/${listed.nights[0]?.id}`;
  const { reportLinks, ...seen } = (await call('GET', path, undefined, key)).body;
  expect(reportLinks).toEqual([LINK]);
  expect(seen).toEqual((await call('GET', path, undefined, null)).body);
});

it('lets only officers save links', async () => {
  const reply = await call('PUT', `consumes/${id}`, {}, null);
  expect(reply.status).toBe(401);
  expect((await forRaiders()).nights).toEqual([]);
});

it('adds, reads again and removes reports, and says so in the activity log', async () => {
  await saved([LINK]);
  expect(await newest()).toBe('added a Warcraft Logs report');
  await saved([LINK, OTHER]);
  expect((await night()).logs).toHaveLength(2);
  await saved([LINK, OTHER], { again: true });
  expect(await newest()).toBe('read 2 Warcraft Logs reports again');
  await saved([OTHER]);
  expect(await newest()).toBe('removed a Warcraft Logs report');
  expect(await w.services.store.list('found')).toHaveLength(1);
  await call('DELETE', `nights/${id}`);
  expect(await w.services.store.list('found')).toEqual([]);
  expect(await w.services.store.list('logs')).toEqual([]);
});

it('keeps what was saved when Warcraft Logs is down', async () => {
  await saved([LINK]);
  w.services.warcraftLogs = () => Promise.reject(new Error('down'));
  expect(await save([LINK], { again: true })).toMatchObject({
    status: 502,
    body: { error: expect.stringContaining('did not answer') },
  });
  expect((await night()).logs).toHaveLength(1);
  // Removing one needs no reading.
  expect((await saved([])).logs).toEqual([]);
});

it('stops an officer who saved over someone else’s change', async () => {
  const { officer } = await night();
  await saved([LINK]);
  expect((await save([OTHER], { version: officer?.version ?? null })).status).toBe(409);
  expect(await w.services.store.list('found')).toHaveLength(1);
});

it('asks before it saves a report from another day', async () => {
  const later = new Date('2027-01-19T12:00:00Z');
  w.services.warcraftLogs = async (...asked) => {
    const reply = await sampleWarcraftLogs(...asked);
    return { ...reply, text: reply.text.replace(/"startTime":1\d{12}/, `"startTime":${+later}`) };
  };
  expect((await save([LINK])).body).toEqual({
    otherDay: [{ title: 'Hyjal Summit (made-up report)', at: later.toISOString(), link: LINK }],
  });
  expect((await night()).logs).toEqual([]);
  expect((await saved([LINK], { otherDay: true })).logs).toHaveLength(1);
  // It was right once, so it isn't asked again.
  expect((await saved([LINK], { again: true })).logs).toHaveLength(1);
});

it('explains a wrong link, too many links and a missing key', async () => {
  expect((await save(['https://example.com/x'])).body.error).toMatch(/link of a Warcraft Logs/);
  expect((await save(Array(5).fill(LINK))).body.error).toMatch(/up to 4 links/);
  w.services.warcraftLogs = null;
  expect(await save([LINK])).toMatchObject({ status: 409 });
  expect((await call('GET', 'consumes')).body.ready).toBe(false);
});

it('remembers a spec an officer picked, and forgets one that can’t be right', async () => {
  const picked = { Mona: 'Arms', Nico: 'Holy', Nobody: 'Fury' };
  expect((await saved([LINK], { picked })).picked).toEqual({ Mona: 'Arms' });
  expect(await newest()).toContain('set Mona to Arms for consumes');
  expect((await saved([LINK])).picked).toEqual({});
});

it('knows the signup’s spec by the in-game name', async () => {
  w.services.warcraftLogs = async (...asked) => {
    const reply = await sampleWarcraftLogs(...asked);
    return { ...reply, text: reply.text.replaceAll('"Aldo"', '"Aldo Tankard"') };
  };
  expect((await saved([LINK])).planned).toEqual({ 'Aldo Tankard': 'Protection' });
});

it('saves a report on its own, for everyone, without touching the raid nights', async () => {
  const nights = await w.services.store.list('night');
  const own = (await call('POST', 'consumes', { link: LINK })).body as ConsumeNight;
  expect(own).toMatchObject({
    title: 'Hyjal Summit (made-up report)',
    startTime: '2027-01-06T01:00:00.000Z',
    own: true,
  });
  expect(await newest()).toBe('saved the consumes of Hyjal Summit (made-up report) on their own');
  expect(await w.services.store.list('night')).toEqual(nights);
  expect((await night()).logs).toEqual([]);

  const open = (await forRaiders()).nights;
  expect(open).toMatchObject([{ title: own.title, own: true, reports: 1 }]);
  const seen = await call('GET', `consumes/${open[0]?.id}`, undefined, null);
  expect(seen.body).toMatchObject({ officer: null, logs: [{ title: own.title }] });
  expect(JSON.stringify([open, seen.body])).not.toContain('aB3dE5gH7jK9mN1p');
  expect(JSON.stringify([open, seen.body])).not.toContain(own.id);
});

it('opens a report that is already saved on its own', async () => {
  const first = (await call('POST', 'consumes', { link: LINK })).body as ConsumeNight;
  const again = (await call('POST', 'consumes', { link: `${LINK}?fight=2` })).body as ConsumeNight;
  expect(again.id).toBe(first.id);
  expect(await w.services.store.list('found')).toHaveLength(1);
});

it('reads a report on its own again, keeps its specs, and removes it', async () => {
  const own = (await call('POST', 'consumes', { link: LINK })).body as ConsumeNight;
  const change = {
    version: own.officer?.version,
    links: [OTHER],
    picked: { Mona: 'Arms' },
    again: true,
    otherDay: false,
  };
  const reply = await call('PUT', `consumes/${own.id}`, change);
  expect(reply.body.night).toMatchObject({ officer: { links: [LINK] }, picked: { Mona: 'Arms' } });
  expect(await newest()).toContain('in the consumes of Hyjal Summit (made-up report)');
  expect((await call('PUT', `consumes/${own.id}`, change)).status).toBe(409);

  for (const method of ['POST', 'PUT', 'DELETE']) {
    const path = method === 'POST' ? 'consumes' : `consumes/${own.id}`;
    expect((await call(method, path, change, null)).status).toBe(401);
  }
  // A night is only removed on its own page.
  await saved([LINK]);
  expect((await call('DELETE', `consumes/${id}`)).status).toBe(404);
  expect((await night()).logs).toHaveLength(1);
  expect((await call('DELETE', `consumes/${own.id}`)).status).toBe(200);
  expect((await forRaiders()).nights).toHaveLength(1);
  expect(await w.services.store.list('found')).toHaveLength(1);
});

describe('a combat log file', () => {
  const move = (from: string, to: string) => call('POST', `consumes/${from}/move`, { nightId: to });

  const at = Date.parse('2027-01-06T01:00:00Z');
  const reader = combatLogReader();
  for (const line of sampleFile(at).split('\n')) reader.add(line);
  const file = reader.raids()[0]?.log as FoundLog;

  it('is saved on a night beside a report, and taken off again', async () => {
    const mana = [{ who: 1, spell: spellOf('Dark Rune'), at, boss: false }];
    const both = await saved([LINK], { file: { ...file, mana }, otherDay: true });
    expect(both.logs).toMatchObject([{ title: expect.any(String) }, { title: 'Hyjal Summit' }]);
    expect(both.logs[1]).toMatchObject({ file: true, fights: file.fights, mana });
    expect(both.officer?.links).toEqual([LINK]);
    expect(await newest()).toContain('added a combat log file');

    // Changing something else leaves it there.
    const picked = { 'Aldo Tankard': 'Arms' };
    expect((await saved([LINK], { picked })).picked).toEqual(picked);
    const without = await saved([LINK], { drop: both.logs[1]?.id });
    expect(without.logs).toHaveLength(1);
    expect(await newest()).toContain('removed a combat log file');
  });

  it('is saved on its own once, and needs no Warcraft Logs key', async () => {
    w.services.warcraftLogs = null;
    const first = await call('POST', 'consumes', { file });
    expect(first).toMatchObject({
      status: 200,
      body: { own: true, title: 'Hyjal Summit', startTime: '2027-01-06T01:00:00.000Z' },
    });
    expect((await call('POST', 'consumes', { file })).body.id).toBe(first.body.id);
    const { nights } = await forRaiders();
    const open = await call('GET', `consumes/${nights[0]?.id}`, undefined, null);
    expect(open.body).toMatchObject({ officer: null, logs: [{ raiders: file.raiders }] });
    expect((await call('DELETE', `consumes/${first.body.id}`)).status).toBe(200);
  });

  it('keeps only consumes, and refuses what isn’t a raid', async () => {
    const [fight] = file.fights as [FoundFight];
    const [raider] = fight.raiders as [FoundRaider];
    const odd = { ...raider, pull: [...raider.pull, 12345], extra: 'x' };
    const more = { ...file, fights: [{ ...fight, raiders: [odd] }] };
    const reply = await call('POST', 'consumes', { file: more });
    expect(reply.body.logs[0].fights[0].raiders).toEqual([raider]);

    for (const wrong of [
      { ...file, fights: [] },
      { ...file, raiders: [{ name: 'Aldo', className: 'Pirate' }] },
      { ...file, fights: [{ ...fight, typeId: 'somewhere' }] },
      { ...file, fights: Array(121).fill(fight) },
      { ...file, mana: [{ who: 0, spell: 12345, at, boss: true }] },
    ]) {
      expect((await call('POST', 'consumes', { file: wrong })).status).toBe(400);
    }
    expect((await call('POST', 'consumes', { file }, null)).status).toBe(401);
  });

  it('moves results saved on their own onto a raid night', async () => {
    const own = (await call('POST', 'consumes', { file })).body.id;
    expect((await forRaiders()).nights).toMatchObject([{ own: true, from: 'log file' }]);
    expect((await call('POST', `consumes/${own}/move`, { nightId: id }, null)).status).toBe(401);
    expect((await move(own, 'nope')).status).toBe(404);
    expect((await move(own, id)).status).toBe(200);
    expect(await newest()).toContain('moved the consumes of Hyjal Summit onto this night');
    expect((await night()).logs).toMatchObject([{ file: true }]);
    expect((await forRaiders()).nights).toMatchObject([{ own: false }]);
    expect((await move(own, id)).status).toBe(404);
  });

  it('does not add a report the night already has', async () => {
    const own = (await call('POST', 'consumes', { link: LINK })).body.id;
    await saved([LINK]);
    expect((await move(own, id)).status).toBe(200);
    expect((await night()).logs).toHaveLength(1);
    expect(await w.services.store.list('found')).toHaveLength(1);
  });

  it('has room for four reports and files together', async () => {
    for (let i = 0; i < 4; i++) await saved([], { file });
    const reply = await save([], { file });
    expect([reply.status, reply.body.error]).toEqual([400, expect.stringContaining('room for 4')]);
  });
});
