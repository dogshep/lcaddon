import type { NightView, SettingsView } from '@raid/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../src/router.ts';
import { connectRaidHelper, type RaidHelper } from '../src/setup/raid-helper-api.ts';
import { csv, discordId, EVENT, KEY, SERVER, type World, world } from './samples.ts';

const CHANNEL = '710000000000000001';
const START = '2027-01-06T01:00:00.000Z';

interface Posted {
  id: string;
  title: string;
  description: string;
  startTime: number;
  softresId?: string;
}

let w: World;
/** Every signup the stand-in for Raid-Helper really posted. */
let discord: Posted[];
let sent: { path: string; body: Record<string, unknown> }[];
let mode: 'fine' | 'lost reply' | 'down' | 'refuses' | 'no sheet';
let listing: boolean;

const raidHelper: RaidHelper = async (method, path, options) => {
  if (method === 'GET') {
    if (!listing) throw new Error('down');
    return { status: 200, text: JSON.stringify({ postedEvents: discord }) };
  }
  const body = options?.body as Record<string, unknown>;
  sent.push({ path, body });
  if (mode === 'down') throw new Error('down');
  if (mode === 'refuses') return { status: 403, text: '{"reason":"missing permission"}' };
  const event: Posted = {
    id: String(910000000000000000n + BigInt(discord.length)),
    title: String(body.title),
    description: String(body.description),
    startTime: Number(body.date),
    ...(body.softres && mode !== 'no sheet' ? { softresId: `Sheet${discord.length}` } : {}),
  };
  discord.push(event);
  if (mode === 'lost reply') throw new Error('cut off');
  return { status: 200, text: JSON.stringify({ status: 'success', event }) };
};

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

const setUp = (patch = {}) =>
  call('POST', 'settings/discord', {
    eventLink: `https://raid-helper.xyz/event/${EVENT}`,
    channelLink: `https://discord.com/channels/${SERVER}/${CHANNEL}`,
    siteUrl: 'https://raids.example',
    ...patch,
  });

const hyjal = (patch = {}) => ({
  title: 'Hyjal Summit',
  startTime: START,
  raids: [
    { typeId: 'hyjal-summit', name: 'Raid 1' },
    { typeId: 'hyjal-summit', name: 'Raid 2' },
  ],
  sheet: { kind: 'new', reserveLimit: 2, discordLogin: false },
  ...patch,
});
const post = (patch = {}) => call('POST', 'nights/post', hyjal(patch));
const see = async (id: string) => (await call('GET', `nights/${id}`)).body as NightView;
const later = (seconds: number) => {
  w.clock = new Date(w.clock.getTime() + seconds * 1000);
};

beforeEach(async () => {
  w = world([], csv([{ n: 1, name: 'Aldo' }]));
  w.services.raidHelper = raidHelper;
  discord = [];
  sent = [];
  mode = 'fine';
  listing = true;
  expect((await setUp()).status).toBe(200);
});

describe('creating a night', () => {
  it('posts one signup with its sheet and links everything together', async () => {
    const { status, body } = await post({ text: 'Bring potions' });
    expect(status).toBe(200);
    expect(sent).toEqual([
      {
        path: `servers/${SERVER}/channels/${CHANNEL}/event`,
        body: {
          leaderId: discordId(99),
          templateId: 'wowforever',
          date: '1799197200',
          time: '1799197200',
          title: 'Hyjal Summit',
          description: `Bring potions\nReserve your loot: {softres}\nSee the raids: https://raids.example/night/${body.id}`,
          softres: {
            instance: 'hyjalsummit',
            faction: 'Horde',
            resLimitPerCharacter: 2,
            discordProtection: false,
            hideReserves: false,
            botBehaviour: 'none',
          },
        },
      },
    ]);
    const { night } = await see(body.id);
    expect(night).toMatchObject({ title: 'Hyjal Summit', startTime: START });
    expect(night.eventId).toBe(discord[0]?.id);
    expect(night.raids.map((r) => r.sheetId)).toEqual(['Sheet0', 'Sheet0']);
  });

  it('shares an earlier night’s sheet instead of making another', async () => {
    const tuesday = (await post()).body.id;
    const { body } = await post({
      startTime: '2027-01-08T01:00:00.000Z',
      sheet: { kind: 'night', nightId: tuesday },
    });
    expect(sent[1]?.body).not.toHaveProperty('softres');
    expect(sent[1]?.body.description).toContain('https://softres.it/raid/Sheet0');
    expect((await see(body.id)).night.raids[0]?.sheetId).toBe('Sheet0');
  });

  it('keeps the signup when the sheet was not made', async () => {
    mode = 'no sheet';
    const { body } = await post();
    const { night, nightVersion } = await see(body.id);
    expect(night).toMatchObject({ sheetMissing: true, eventId: discord[0]?.id });
    const raids = night.raids.map(({ id, typeId, name }) => ({
      id,
      typeId,
      name,
      sheetLink: 'Ab12Cd34',
    }));
    await call('PATCH', `nights/${body.id}`, { version: nightVersion, raids });
    expect((await see(body.id)).night.sheetMissing).toBeUndefined();
    expect(discord).toHaveLength(1);
  });

  it('refuses what Raid-Helper cannot make, before posting anything', async () => {
    const mixed = [
      { typeId: 'hyjal-summit', name: 'Raid 1' },
      { typeId: 'onyxias-lair', name: 'Onyxia' },
    ];
    expect((await post({ raids: mixed })).status).toBe(400);
    expect((await post({ startTime: '2027-01-01T01:00:00.000Z' })).status).toBe(400);
    expect((await post({ sheet: { kind: 'night', nightId: 'nothing' } })).status).toBe(400);
    expect((await call('POST', 'nights/post', hyjal(), null)).status).toBe(401);
    expect(sent).toHaveLength(0);
  });

  it('explains what is missing, and pasted links still work', async () => {
    w.services.raidHelper = null;
    const refused = await post();
    expect(refused).toMatchObject({ status: 409 });
    expect(refused.body.error).toContain('key');
    const pasted = await call('POST', 'nights', { eventLink: EVENT, raids: hyjal().raids });
    expect(pasted.status).toBe(200);
  });
});

describe('never posting twice', () => {
  it('handles two presses at once', async () => {
    const replies = await Promise.all([post(), post()]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(discord).toHaveLength(1);
  });

  it('opens the same night when it is created again', async () => {
    const first = await post();
    expect((await post()).body).toEqual(first.body);
    expect(discord).toHaveLength(1);
  });

  it('finds the signup after a lost reply', async () => {
    mode = 'lost reply';
    expect((await post()).status).toBe(502);
    mode = 'fine';
    const { status, body } = await post();
    expect(status).toBe(200);
    expect(discord).toHaveLength(1);
    expect((await see(body.id)).night).toMatchObject({ eventId: discord[0]?.id });
    expect((await see(body.id)).night.raids[0]?.sheetId).toBe('Sheet0');
  });

  it('waits while it cannot tell, then posts once it can', async () => {
    mode = 'down';
    listing = false;
    expect((await post()).status).toBe(502);
    mode = 'fine';
    later(300);
    expect((await post()).status).toBe(502);
    listing = true;
    expect((await post()).status).toBe(200);
    expect(discord).toHaveLength(1);
  });

  it('gives a signup time to be listed', async () => {
    mode = 'down';
    await post();
    mode = 'fine';
    later(10);
    expect((await post()).status).toBe(409);
    expect(discord).toHaveLength(0);
    later(60);
    expect((await post()).status).toBe(200);
  });

  it('tries again after a clear no', async () => {
    mode = 'refuses';
    const refused = await post();
    expect(refused.body.error).toContain('missing permission');
    mode = 'fine';
    expect((await post()).status).toBe(200);
    expect(discord).toHaveLength(1);
  });
});

describe('the Discord setup', () => {
  it('shows officers the channel but no key or ids of people', async () => {
    const { body } = await call('GET', 'settings');
    expect(body as SettingsView).toMatchObject({
      hasRaidHelperKey: true,
      discord: { channelLink: `https://discord.com/channels/${SERVER}/${CHANNEL}` },
    });
    expect(JSON.stringify(body)).not.toContain(discordId(99));
  });

  it('refuses a channel from another server', async () => {
    const other = `https://discord.com/channels/720000000000000001/${CHANNEL}`;
    expect((await setUp({ channelLink: other })).status).toBe(400);
    expect((await setUp({ channelLink: 'https://example.com' })).status).toBe(400);
  });
});

describe('the Raid-Helper key', () => {
  const SECRET = 'made-up-raid-helper-key';

  it('goes only to Raid-Helper and is cut from every reply', async () => {
    const send = vi.fn(async () => new Response(`{"reason":"bad ${SECRET}"}`, { status: 400 }));
    w.services.raidHelper = connectRaidHelper(` ${SECRET}\n`, send as unknown as typeof fetch);
    const { status, body } = await post();
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(new URL(url).origin).toBe('https://raid-helper.xyz');
    expect(new Headers(init.headers).get('authorization')).toBe(SECRET);
    expect(status).toBe(502);
    expect(body.error).toContain('bad [key]');
    expect(JSON.stringify(await w.services.store.list('posting'))).not.toContain(SECRET);
  });

  it('counts as missing when it is empty', () => {
    expect(connectRaidHelper(undefined)).toBeNull();
    expect(connectRaidHelper(' ')).toBeNull();
  });
});
