import type { NightView } from '@raid/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../src/router.ts';
import { connectDiscordWebhook, type DiscordWebhook } from '../src/setup/discord-webhook.ts';
import { EVENT, eventJson, type FakeSignup, KEY, SERVER, type World, world } from './samples.ts';

const FORUM = '710000000000000001';
const NEW_THREAD = '710000000000000002';
const OTHER = '710000000000000003';
const SITE = 'https://raids.example';

interface Sent {
  method: string;
  path: string;
  // biome-ignore lint/suspicious/noExplicitAny: the shape is Discord's
  body: any;
}

let w: World;
let sent: Sent[];
/** Messages in the stand-in for Discord, by id, with the thread each is in. */
let messages: Map<string, string>;
/** What the webhook belongs to, and the threads it can reach. */
let isForum: boolean;
let threads: Set<string>;
let iconsAllowed: boolean;
let fail: { status: number; text: string } | 'silent' | null;

const problem = (status: number, code: number) => ({
  status,
  text: JSON.stringify({ code, message: 'made-up' }),
});

const discord: DiscordWebhook = {
  id: '720000000000000001',
  call: async (method, path, body) => {
    if (method === 'GET') {
      return { status: 200, text: JSON.stringify({ channel_id: FORUM, guild_id: SERVER }) };
    }
    sent.push({ method, path, body });
    if (fail === 'silent') throw new Error('cut off');
    if (fail) return fail;
    const url = new URL(path, 'https://x.example/');
    let thread = url.searchParams.get('thread_id');
    if (thread && !threads.has(thread)) return problem(404, 10003);
    if (method === 'PATCH') {
      const id = url.pathname.split('/').at(-1) ?? '';
      return messages.get(id) === (thread ?? FORUM)
        ? { status: 200, text: JSON.stringify(body) }
        : problem(404, 10008);
    }
    const name = (body as { thread_name?: string }).thread_name;
    if (isForum && !thread) {
      if (!name) return problem(400, 220001);
      thread = NEW_THREAD;
      threads.add(thread);
    }
    const id = String(730000000000000000n + BigInt(messages.size));
    messages.set(id, thread ?? FORUM);
    const seen = iconsAllowed
      ? body
      : JSON.parse(JSON.stringify(body).replace(/<(:\w+:)\d+>/g, '$1'));
    return { status: 200, text: JSON.stringify({ ...seen, id, channel_id: thread ?? FORUM }) };
  },
};

async function call(method: string, path: string, body: unknown = {}, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

const RAIDS = [
  { typeId: 'hyjal-summit', name: 'Raid 1' },
  { typeId: 'hyjal-summit', name: 'Raid 2' },
];

async function plan(people: FakeSignup[], input: object = { eventLink: EVENT }) {
  w.event = eventJson(people);
  const { body } = await call('POST', 'nights', { raids: RAIDS, ...input });
  return body.id as string;
}
const see = async (id: string, key: string | null = KEY) =>
  (await call('GET', `nights/${id}`, {}, key)).body as NightView;

/** Puts everyone who signed up in the first raid, in this order. */
async function fill(id: string, order = (ids: string[]) => ids) {
  const view = await see(id);
  const slots = order(view.signups.map((p) => p.id)).map((p) => ({ id: p, pinned: false }));
  const { status } = await call('PUT', `nights/${id}/rosters`, {
    version: view.rostersVersion,
    rosters: { slots: { [view.night.raids[0]?.id ?? '']: slots }, benched: [] },
  });
  expect(status).toBe(200);
}

async function post(id: string, patch = {}) {
  const view = await see(id);
  return call('POST', `nights/${id}/rosters/post`, {
    nightVersion: view.nightVersion,
    rostersVersion: view.rostersVersion,
    siteUrl: SITE,
    ...patch,
  });
}

const TWO = [
  { n: 1, name: 'Aldo', spec: 'Protection' },
  { n: 2, name: 'Bree', spec: 'Holy1' },
];

beforeEach(() => {
  w = world();
  w.services.discord = discord;
  sent = [];
  messages = new Map();
  isForum = true;
  iconsAllowed = true;
  threads = new Set([EVENT]);
  fail = null;
});

describe('posting rosters', () => {
  it("posts in the signup's own forum thread, quietly", async () => {
    const id = await plan(TWO);
    await fill(id);
    const { status, body } = await post(id);
    expect(status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      method: 'POST',
      path: `?wait=true&thread_id=${EVENT}`,
      body: {
        content: `**Test Hyjal, Tue Jan 5**\nRosters may still change. [Open the raid page](<${SITE}/night/${id}>)`,
        allowed_mentions: { parse: [] },
        flags: 4096,
      },
    });
    expect(sent[0]?.body.embeds).toHaveLength(2);
    expect(sent[0]?.body.embeds[0]).toMatchObject({
      title: 'Raid 1',
      description: '8:00 PM Eastern, 2 of 20',
      footer: { text: expect.stringMatching(/^Open for pugs: 1 tank, /) },
    });
    expect(sent[0]?.body.embeds[0].fields).toEqual([
      {
        name: 'Group 1',
        value:
          '<:WarriorProtection:637564444834136065> Aldo\n<:PaladinHoly:637564297622454272> Bree',
        inline: true,
      },
    ]);
    expect(body.officer.discordPost).toEqual({
      ready: true,
      sent: {
        at: w.clock.toISOString(),
        link: `https://discord.com/channels/${SERVER}/${EVENT}/730000000000000000`,
        changed: false,
        noIcons: false,
      },
    });
    expect(JSON.stringify(await see(id, null))).not.toContain('discordPost');
  });

  it('updates the same post after a change', async () => {
    const id = await plan(TWO);
    await fill(id);
    await post(id);
    await fill(id, (ids) => ids.reverse());
    expect((await see(id)).officer?.discordPost.sent?.changed).toBe(true);
    w.clock = new Date(w.clock.getTime() + 1000);
    const { body } = await post(id);
    expect(body.officer.discordPost.sent.changed).toBe(false);
    expect(messages.size).toBe(1);
    expect(sent[1]).toMatchObject({
      method: 'PATCH',
      path: `/messages/730000000000000000?thread_id=${EVENT}`,
      body: { allowed_mentions: { parse: [] } },
    });
    expect(sent[1]?.body.embeds[0].fields[0].value).toMatch(/^<:PaladinHoly:\d+> Bree\n/);
    const { entries } = (await call('GET', 'activity')).body;
    expect(entries[0].text).toBe('updated the rosters in Discord');
  });

  it('says when Discord hides the icons, until an update shows them', async () => {
    iconsAllowed = false;
    const id = await plan(TWO);
    await fill(id);
    expect((await post(id)).body.officer.discordPost.sent.noIcons).toBe(true);
    iconsAllowed = true;
    expect((await post(id)).body.officer.discordPost.sent.noIcons).toBe(false);
  });

  it('puts two groups in each row', async () => {
    const id = await plan(Array.from({ length: 16 }, (_, n) => ({ n, name: `P${n}` })));
    await fill(id);
    await post(id);
    const names = sent[0]?.body.embeds[0].fields.map((f: { name: string }) => f.name);
    const blank = '\u200b';
    expect(names).toEqual(['Group 1', 'Group 2', blank, 'Group 3', 'Group 4', blank]);
  });

  it('posts again if someone deleted the post', async () => {
    const id = await plan(TWO);
    await fill(id);
    await post(id);
    messages.set('730000000000000000', 'deleted');
    expect((await post(id)).status).toBe(200);
    expect(sent.map((x) => x.method)).toEqual(['POST', 'PATCH', 'POST']);
  });

  it('uses a normal channel when the signup is in one', async () => {
    isForum = false;
    const id = await plan(TWO);
    w.event = w.event.replace(`"channelId":"${EVENT}"`, `"channelId":"${FORUM}"`);
    await fill(id);
    expect((await post(id)).status).toBe(200);
    expect(sent[0]?.path).toBe('?wait=true');
    await post(id);
    expect(sent[1]?.path).toBe('/messages/730000000000000000');
  });

  it('opens its own forum thread for a night without a signup', async () => {
    const id = await plan([], { title: 'Onyxia', startTime: '2027-01-06T01:00:00.000Z' });
    await call('POST', `nights/${id}/signups`, { name: 'Bo', className: 'Mage', spec: 'Fire' });
    await fill(id);
    expect((await post(id)).status).toBe(200);
    expect(sent[1]?.body.thread_name).toBe('Onyxia, Tue Jan 5');
    await post(id);
    expect(sent[2]?.path).toBe(`/messages/730000000000000000?thread_id=${NEW_THREAD}`);
  });

  it('never lets a name mention anyone or change the layout', async () => {
    const id = await plan([{ n: 1, name: '<@123456789012345678> @everyone **x** [a](https://b)' }]);
    await fill(id);
    await post(id);
    expect(sent[0]?.body.embeds[0].fields[0].value).toContain(
      '> \\<\\@123456789012345678\\> \\@everyone \\*\\*x\\*\\* \\[a\\](https\\://b)',
    );
  });

  it('leaves out icons when the post would be too long', async () => {
    const people = Array.from({ length: 40 }, (_, n) => ({
      n,
      name: `${n}`.padEnd(32, 'w'),
      spec: 'Marksmanship',
    }));
    const size40 = [
      { typeId: 'onyxias-lair', name: 'A', startTime: '2027-01-06T01:00:00.000Z' },
      { typeId: 'onyxias-lair', name: 'B', startTime: '2027-01-06T03:00:00.000Z' },
      { typeId: 'onyxias-lair', name: 'C', startTime: '2027-01-06T05:00:00.000Z' },
    ];
    const id = await plan(people, { eventLink: EVENT, raids: size40 });
    const view = await see(id);
    const everyone = view.signups.map((p) => ({ id: p.id, pinned: false }));
    const slots = Object.fromEntries(view.night.raids.map((r) => [r.id, everyone]));
    const saved = await call('PUT', `nights/${id}/rosters`, {
      version: null,
      rosters: { slots, benched: [] },
    });
    expect(saved.status).toBe(200);
    expect((await post(id)).status).toBe(200);
    expect(JSON.stringify(sent[0]?.body)).not.toContain('<:');
  });
});

describe('when it cannot post', () => {
  it('says what is missing', async () => {
    const id = await plan(TWO);
    expect((await post(id)).body.error).toBe('Save the rosters first');
    await fill(id);
    expect((await post(id, { rostersVersion: 'old' })).status).toBe(409);
    expect((await call('POST', `nights/${id}/rosters/post`, {}, null)).status).toBe(401);
    w.services.discord = null;
    expect((await post(id)).body.error).toBe('The Discord webhook is not saved in Azure yet');
    expect(sent).toEqual([]);
  });

  it('explains a signup the webhook cannot reach, and a webhook that is gone', async () => {
    const id = await plan(TWO);
    await fill(id);
    w.event = w.event.replace(`"channelId":"${EVENT}"`, `"channelId":"${OTHER}"`);
    expect((await post(id)).body.error).toMatch(/can't reach this night's signup/);
    fail = problem(404, 10015);
    expect((await post(id)).body.error).toMatch(/no longer exists/);
    expect((await see(id)).officer?.discordPost.sent).toBeNull();
  });

  it('explains a closed thread, a busy Discord and other refusals', async () => {
    const id = await plan(TWO);
    await fill(id);
    fail = problem(400, 50083);
    expect((await post(id)).body.error).toContain('Discord has closed the thread');
    fail = { status: 429, text: '' };
    expect((await post(id)).body.error).toContain('Try again in a minute');
    fail = problem(403, 50013);
    expect((await post(id)).body.error).toBe('Discord refused with error 403: made-up');
  });

  it('warns that a post without an answer may be there', async () => {
    const id = await plan(TWO);
    await fill(id);
    fail = 'silent';
    expect((await post(id)).body.error).toMatch(/may be there already/);
    fail = null;
    expect((await post(id)).status).toBe(200);
  });

  it('makes one post when two officers press the button together', async () => {
    const id = await plan(TWO);
    await fill(id);
    const replies = await Promise.all([post(id), post(id)]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(messages.size).toBe(1);
  });
});

describe('the webhook address', () => {
  const address = 'https://discord.com/api/webhooks/720000000000000001/made-up_token';

  it('is only accepted if it is a Discord webhook', () => {
    expect(connectDiscordWebhook(undefined)).toBeNull();
    expect(
      connectDiscordWebhook('https://example.com/api/webhooks/720000000000000001/x'),
    ).toBeNull();
    expect(connectDiscordWebhook(` ${address} `)?.id).toBe('720000000000000001');
  });

  it('never appears in a reply', async () => {
    const send = vi.fn(async () => new Response('failed at /made-up_token', { status: 400 }));
    const reply = await connectDiscordWebhook(address, send)?.call('POST', '?wait=true', {});
    expect(reply).toEqual({ status: 400, text: 'failed at /[secret]' });
    expect(send).toHaveBeenCalledWith(
      'https://discord.com/api/v10/webhooks/720000000000000001/made-up_token?wait=true',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
