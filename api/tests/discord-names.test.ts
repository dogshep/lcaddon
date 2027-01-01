import type { DiscordNamesView } from '@raid/shared';
import { expect, it } from 'vitest';
import { sampleDiscordBot } from '../src/dev/sample.ts';
import { handle } from '../src/router.ts';
import { discordId, EVENT, KEY, SERVER, world } from './samples.ts';

async function setUp() {
  const w = world([{ n: 0, name: 'Aldo' }]);
  w.services.discordBot = sampleDiscordBot();
  const call = async (method: string, path: string, body?: unknown, key: string | null = KEY) => {
    const reply = await handle(w.services, { method, path, key, body });
    return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
  };
  await call('POST', 'settings/discord', {
    eventLink: EVENT,
    channelLink: `https://discord.com/channels/${SERVER}/710000000000000001`,
    siteUrl: 'https://example.com',
  });
  const night = await call('POST', 'nights', {
    eventLink: EVENT,
    raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
  });
  await call('POST', `nights/${night.body.id}/signups`, {
    name: 'Newby',
    className: 'Warrior',
    spec: 'Fury',
  });
  const view = async () => (await call('GET', 'discord-names')).body as DiscordNamesView;
  return { w, call, view };
}

it('lists everyone for officers, and saves a pick without any Discord ID or name', async () => {
  const { w, call, view } = await setUp();
  const before = await view();
  expect(before.people).toMatchObject([
    { name: 'Newby', state: 'unset', likely: { name: 'Newby' } },
    { name: 'Aldo', state: 'exact' },
  ]);
  expect(JSON.stringify(before)).not.toContain(discordId(0));

  const [hand] = before.people;
  const member = hand?.likely?.code;
  expect(await call('PUT', `discord-names/${hand?.id}`, { member })).toMatchObject({ status: 200 });
  expect((await view()).people.map((p) => p.state)).toEqual(['exact', 'set']);
  const saved = await w.services.store.get('discord-links', 'guild');
  expect(saved?.value).toEqual({ [hand?.id ?? '']: member });
  const log = JSON.stringify((await call('GET', 'activity')).body);
  expect(log).toContain('set who Newby is in Discord');

  await call('PUT', `discord-names/${hand?.id}`, { member: null });
  expect((await view()).people[0]?.state).toBe('unset');
});

it('lets an officer override an automatic match and go back to it', async () => {
  const { call, view } = await setUp();
  const before = await view();
  const aldo = before.people.find((p) => p.name === 'Aldo');
  const other = before.members.find((m) => m.name === 'Shy');
  await call('PUT', `discord-names/${aldo?.id}`, { member: other?.code });
  const changed = (await view()).people.find((p) => p.id === aldo?.id);
  expect(changed).toMatchObject({ state: 'set', member: { name: 'Shy' }, automatic: true });
  await call('PUT', `discord-names/${aldo?.id}`, { member: null });
  expect((await view()).people.find((p) => p.id === aldo?.id)?.state).toBe('exact');
});

it('refuses strangers and anyone without an officer link', async () => {
  const { call, view } = await setUp();
  const [hand] = (await view()).people;
  expect(await call('PUT', `discord-names/${hand?.id}`, { member: 'nobody' })).toMatchObject({
    status: 400,
  });
  expect(await call('GET', 'discord-names', undefined, null)).toMatchObject({ status: 401 });
  const reviewer = await call('POST', 'reviewers', { name: 'Reva' });
  const key = reviewer.body.key as string;
  expect(await call('GET', 'discord-names', undefined, key)).toMatchObject({ status: 401 });
});

it('still lists people when Discord cannot be read', async () => {
  const { w, view } = await setUp();
  w.services.discordBot = null;
  const found = await view();
  expect(found.error).toMatch(/bot key/);
  expect(found.people.map((p) => p.state)).toEqual(['unknown', 'unknown']);
});
