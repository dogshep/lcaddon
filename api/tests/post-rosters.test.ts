import type { Job, NightView } from '@raid/shared';
import { rosterPost } from '@raid/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handle } from '../src/router.ts';
import { connectDiscordWebhook, type DiscordWebhook } from '../src/setup/discord-webhook.ts';
import {
  csv,
  EVENT,
  eventJson,
  type FakeSignup,
  KEY,
  SERVER,
  type World,
  world,
} from './samples.ts';

const FORUM = '710000000000000001';
const NEW_THREAD = '710000000000000002';
const OTHER = '710000000000000003';
const SITE = 'https://raids.example';

interface Sent {
  method: string;
  path: string;
  // biome-ignore lint/suspicious/noExplicitAny: the shape is Discord's
  body: any;
  picture?: Uint8Array;
}

let w: World;
let sent: Sent[];
/** Messages in the stand-in for Discord, by id, with the thread each is in. */
let messages: Map<string, string>;
/** What the webhook belongs to, and the threads it can reach. */
let isForum: boolean;
let threads: Set<string>;
/** Makes only the message with the jobs fail. */
let failJobs: { status: number; text: string } | null;
let fail: { status: number; text: string } | 'silent' | null;

const isPng = (picture?: Uint8Array) =>
  Buffer.from(picture ?? [])
    .subarray(1, 4)
    .toString() === 'PNG';

const problem = (status: number, code: number) => ({
  status,
  text: JSON.stringify({ code, message: 'made-up' }),
});

const discord: DiscordWebhook = {
  id: '720000000000000001',
  call: async (method, path, body, picture) => {
    if (method === 'GET') {
      return { status: 200, text: JSON.stringify({ channel_id: FORUM, guild_id: SERVER }) };
    }
    sent.push({ method, path, body, picture });
    if (fail === 'silent') throw new Error('cut off');
    if (fail) return fail;
    if (failJobs && JSON.stringify(body ?? '').includes('Boss jobs')) return failJobs;
    const url = new URL(path, 'https://x.example/');
    let thread = url.searchParams.get('thread_id');
    if (thread && !threads.has(thread)) return problem(404, 10003);
    if (method !== 'POST') {
      const id = url.pathname.split('/').at(-1) ?? '';
      if (messages.get(id) !== (thread ?? FORUM)) return problem(404, 10008);
      if (method === 'DELETE') messages.set(id, 'deleted');
      return { status: 200, text: '{}' };
    }
    const name = (body as { thread_name?: string }).thread_name;
    if (isForum && !thread) {
      if (!name) return problem(400, 220001);
      thread = NEW_THREAD;
      threads.add(thread);
    }
    const id = String(730000000000000000n + BigInt(messages.size));
    messages.set(id, thread ?? FORUM);
    return { status: 200, text: JSON.stringify({ id, channel_id: thread ?? FORUM }) };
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
  threads = new Set([EVENT]);
  fail = null;
  failJobs = null;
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
        content: `**Test Hyjal, Tue Jan 5**\nRosters may still change.\n[Open the raid page](<${SITE}/night/${id}>)\nLast updated <t:${w.clock.getTime() / 1000}:f>`,
        allowed_mentions: { parse: [] },
        flags: 4096,
      },
    });
    expect(sent[0]?.body.attachments[0].description).toBe(
      'Raid 1, 8:00 PM Eastern, 2 of 20. Group 1: Aldo, Bree. Raid 2, 8:00 PM Eastern, 0 of 20',
    );
    expect(isPng(sent[0]?.picture)).toBe(true);
    expect(body.officer.discordPost).toEqual({
      ready: true,
      sent: {
        at: w.clock.toISOString(),
        link: `https://discord.com/channels/${SERVER}/${EVENT}/730000000000000000`,
        changed: false,
      },
    });
    expect(JSON.stringify(await see(id, null))).not.toContain('discordPost');
  });

  it('shows every group, also when nobody is in it', async () => {
    const id = await plan(TWO);
    await fill(id);
    const groups = rosterPost(await see(id)).raids.map((r) => r.groups.map((g) => g.open));
    expect(groups).toEqual([
      [3, 5, 5, 5],
      [5, 5, 5, 5],
    ]);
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
      body: { allowed_mentions: { parse: [] }, embeds: [] },
    });
    expect(sent[1]?.body.attachments[0].description).toContain('Group 1: Bree, Aldo');
    expect(sent[1]?.picture).not.toEqual(sent[0]?.picture);
    const { entries } = (await call('GET', 'activity')).body;
    expect(entries[0].text).toBe('updated the rosters in Discord');
  });

  it('links the sheet and marks only people known to have no reserves', async () => {
    const raids = [
      { typeId: 'hyjal-summit', name: 'Raid 1', sheetLink: 'Ab12Cd34' },
      { typeId: 'hyjal-summit', name: 'Raid 2' },
    ];
    // Aldo reserved, Bree did not, and Cato reserved on two characters that match neither.
    w.sheet = csv([
      { n: 1, name: 'Aldo' },
      { n: 3, name: 'Catone' },
      { n: 3, name: 'Catwo' },
    ]);
    const id = await plan([...TWO, { n: 3, name: 'Cato', spec: 'Fire' }], {
      eventLink: EVENT,
      raids,
    });
    await fill(id);
    await post(id);
    expect(sent[0]?.body.content).toContain(
      '\n[Pick or change your soft reserves](<https://softres.it/raid/Ab12Cd34>)\n[Open the raid page]',
    );
    const words = () => sent.at(-1)?.body.attachments[0].description;
    expect(words()).toContain('Group 1: Aldo, Bree, Cato. No soft reserves: Bree. Raid 2');

    w.sheet = csv([1, 2, 3].map((n) => ({ n, name: `Name${n}` })));
    w.clock = new Date(w.clock.getTime() + 10 * 60_000);
    await call('POST', `nights/${id}/refresh`);
    expect((await see(id)).officer?.discordPost.sent?.changed).toBe(true);
    await post(id);
    expect(words()).not.toContain('No soft reserves');
  });

  it('marks nobody while the sheet has never been read', async () => {
    w.down = true;
    const id = await plan([], {
      title: 'Test',
      startTime: '2027-01-06T01:00:00.000Z',
      raids: [{ typeId: 'hyjal-summit', name: 'Raid 1', sheetLink: 'Ab12Cd34' }],
    });
    await call('POST', `nights/${id}/signups`, { name: 'Aldo', className: 'Mage', spec: 'Fire' });
    await fill(id);
    await post(id);
    expect(sent[0]?.body.attachments[0].description).toContain('Group 1: Aldo');
    expect(sent[0]?.body.attachments[0].description).not.toContain('No soft reserves');
  });

  describe('before the raid', () => {
    const START = Date.parse('2027-01-06T01:00:00.000Z');
    const minutesBefore = (m: number) => {
      w.clock = new Date(START - m * 60_000);
    };
    const check = () =>
      handle(w.services, {
        method: 'POST',
        path: 'schedule/run',
        key: null,
        scheduleKey: w.services.scheduleKey ?? '',
        body: {},
      });
    const rename = (name: string) => {
      w.event = eventJson([{ n: 1, name, spec: 'Protection' }, ...TWO.slice(1)]);
    };

    beforeEach(() => {
      w.services.scheduleKey = 'made-up-schedule-key';
    });

    it('updates the post 2 hours, 1 hour and 15 minutes before', async () => {
      const id = await plan(TWO);
      expect((await see(id)).night.startTime).toBe(new Date(START).toISOString());
      await fill(id);
      await post(id);
      const updates = async (m: number) => {
        const before = sent.length;
        minutesBefore(m);
        expect((await check()).status).toBe(200);
        return sent.slice(before).map((x) => x.method);
      };
      rename('One');
      expect(await updates(121)).toEqual([]);
      expect(await updates(118)).toEqual(['PATCH']);
      rename('Two');
      expect(await updates(113)).toEqual([]);
      expect(await updates(60)).toEqual(['PATCH']);
      // Nothing changed, and that is looked at only once.
      expect(await updates(15)).toEqual([]);
      rename('Three');
      expect(await updates(10)).toEqual([]);
      expect(await updates(-1)).toEqual([]);
      expect(sent.at(-1)?.body.attachments[0].description).toContain('Two');
      expect(sent.at(-1)?.body.flags).toBeUndefined();
      const { entries } = (await call('GET', 'activity')).body;
      expect(entries[0]).toMatchObject({ text: 'updated the rosters in Discord' });
    });

    it('tries again after a failure, but never posts anew', async () => {
      const id = await plan(TWO);
      await fill(id);
      minutesBefore(100);
      await check();
      expect(sent).toHaveLength(0);
      await post(id);
      rename('One');
      minutesBefore(59);
      fail = { status: 500, text: '' };
      await check();
      fail = null;
      messages.set('730000000000000000', 'deleted');
      minutesBefore(54);
      await check();
      minutesBefore(49);
      await check();
      expect(sent.map((x) => x.method)).toEqual(['POST', 'PATCH', 'PATCH']);
    });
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

  it('never lets a title mention anyone or change the layout', async () => {
    const id = await plan(TWO, { eventLink: EVENT, title: '@everyone **x** [a](https://b)' });
    await fill(id);
    await post(id);
    expect(sent[0]?.body.content).toContain('\\@everyone \\*\\*x\\*\\* \\[a\\](https\\://b)');
  });

  it('shows officers the picture before it is posted', async () => {
    const id = await plan(TWO);
    await fill(id);
    const { body } = await call('GET', `nights/${id}/rosters/picture`);
    await post(id);
    expect(Buffer.from(body.png, 'base64').equals(Buffer.from(sent[0]?.picture ?? []))).toBe(true);
    expect((await call('GET', `nights/${id}/rosters/picture`, {}, null)).status).toBe(401);
  });
});

describe('posting boss jobs with the rosters', () => {
  const KICK: Job = {
    id: 'kick',
    boss: 'Test Boss',
    name: 'Kick',
    need: null,
    prefer: null,
    count: 2,
    inOrder: true,
    mark: 'Moon',
    tip: '',
  };
  /** Gives the job to the first people signed up. */
  async function giveJob(id: string, count: number) {
    const view = await see(id);
    const raidId = view.night.raids[0]?.id ?? '';
    const people = view.signups.slice(0, count).map((p) => p.id);
    const body = { raidId, version: view.jobs[raidId]?.version ?? 0, jobs: [KICK] };
    const reply = await call('PUT', `nights/${id}/jobs`, { ...body, people: { kick: people } });
    expect(reply).toMatchObject({ status: 200 });
  }
  async function planWithJob() {
    const id = await plan(TWO);
    await fill(id);
    const lists = (await call('GET', 'jobs')).body as { typeId: string; version: string }[];
    const version = lists.find((l) => l.typeId === 'hyjal-summit')?.version;
    const list = await call('PUT', 'jobs/hyjal-summit', { version, on: true, jobs: [KICK] });
    expect(list.status).toBe(200);
    await giveJob(id, 1);
    return id;
  }
  const versions = (view: NightView) =>
    Object.fromEntries(Object.entries(view.jobs).map(([raid, jobs]) => [raid, jobs.version]));
  const postAll = async (id: string) => post(id, { jobs: versions(await see(id)) });
  const changed = async (id: string) => (await see(id)).officer?.discordPost.sent?.changed;

  it('puts them in their own message below, quietly', async () => {
    const id = await planWithJob();
    const { body: preview } = await call('GET', `nights/${id}/rosters/picture`);
    expect((await postAll(id)).status).toBe(200);
    expect(sent.map((x) => x.method)).toEqual(['POST', 'POST']);
    expect(sent[1]).toMatchObject({
      path: `?wait=true&thread_id=${EVENT}`,
      body: {
        content: `**Boss jobs for Test Hyjal, Tue Jan 5**\nType your name on [the raid page](<${SITE}/night/${id}>) to see only yours.`,
        attachments: [
          {
            filename: 'jobs.png',
            description: 'Jobs in Raid 1. Test Boss: Kick (Moon), Aldo, open',
          },
        ],
        allowed_mentions: { parse: [] },
        flags: 4096,
      },
    });
    expect(isPng(sent[1]?.picture)).toBe(true);
    expect(Buffer.from(sent[1]?.picture ?? []).toString('base64')).toBe(preview.jobsPng);
    expect(await changed(id)).toBe(false);
  });

  it('updates the same message after a change, and takes it away with the last job', async () => {
    const id = await planWithJob();
    await postAll(id);
    await giveJob(id, 2);
    expect(await changed(id)).toBe(true);
    await postAll(id);
    expect(sent.slice(2).map((x) => x.method)).toEqual(['PATCH', 'PATCH']);
    expect(sent[3]?.body.attachments[0].description).toContain('Aldo, Bree');
    await giveJob(id, 0);
    expect(await changed(id)).toBe(true);
    await postAll(id);
    expect(sent.at(-1)).toMatchObject({
      method: 'DELETE',
      path: `/messages/730000000000000001?thread_id=${EVENT}`,
    });
    expect(await changed(id)).toBe(false);
    expect(messages.size).toBe(2);
  });

  it('adds jobs filled after the rosters were posted', async () => {
    const id = await planWithJob();
    await giveJob(id, 0);
    await postAll(id);
    expect(messages.size).toBe(1);
    await giveJob(id, 1);
    expect(await changed(id)).toBe(true);
    await postAll(id);
    expect(sent.map((x) => x.method)).toEqual(['POST', 'PATCH', 'POST']);
    expect(messages.size).toBe(2);
  });

  it('says when only the jobs failed, and posts the rosters once', async () => {
    const id = await planWithJob();
    failJobs = problem(400, 50083);
    const { status, body } = await postAll(id);
    expect(status).toBe(502);
    expect(body.error).toMatch(/^The rosters are in Discord, but the boss jobs are not up to date/);
    expect(await changed(id)).toBe(true);
    const { entries } = (await call('GET', 'activity')).body;
    const texts = entries.map((entry: { text: string }) => entry.text);
    expect(texts).toContain('posted the rosters in Discord');
    failJobs = null;
    expect((await postAll(id)).status).toBe(200);
    expect(messages.size).toBe(2);
    expect(await changed(id)).toBe(false);
  });

  it('posts nothing if the jobs changed since the preview', async () => {
    const id = await planWithJob();
    const jobs = versions(await see(id));
    await giveJob(id, 2);
    expect((await post(id, { jobs })).status).toBe(409);
    expect(sent).toEqual([]);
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

  it('sends a picture together with the message', async () => {
    const send = vi.fn<typeof fetch>(async () => new Response('{}'));
    const picture = new Uint8Array([1, 2, 3]);
    await connectDiscordWebhook(address, send)?.call('POST', '', { content: 'Hi' }, picture);
    const form = send.mock.calls[0]?.[1]?.body as FormData;
    expect(form.get('payload_json')).toBe('{"content":"Hi"}');
    const file = form.get('files[0]') as File;
    expect([file.name, file.type, file.size]).toEqual(['rosters.png', 'image/png', 3]);
  });
});
