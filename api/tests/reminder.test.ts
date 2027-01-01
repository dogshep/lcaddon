import type { ActivityView, DiscordNamesView, ReminderPreview } from '@raid/shared';
import { beforeEach, expect, it } from 'vitest';
import { REMINDER_ROLE, sampleDiscordBot } from '../src/dev/sample.ts';
import { handle } from '../src/router.ts';
import { connectDiscordBot, type DiscordBot } from '../src/setup/discord-bot.ts';
import { discordId, EVENT, KEY, SERVER, type World, world } from './samples.ts';

// Of those with the role, Aldo (0) has signed up. Newby (90) and Shy (91) have not.
const ALDO = [{ n: 0, name: 'Aldo' }];
const SUNDAY_NOON = new Date('2027-01-03T17:01:00Z');

let w: World;
let bot: DiscordBot;
/** Who was sent what, by Discord number. */
let dms: { to: string; text: string }[];
let answer: (path: string) => number;

async function call(method: string, path: string, body?: unknown, key: string | null = KEY) {
  const reply = await handle(w.services, { method, path, key, body });
  return { status: reply.status, body: JSON.parse(JSON.stringify(reply.body)) };
}

async function ok<T>(method: string, path: string, body?: unknown): Promise<T> {
  const reply = await call(method, path, body);
  expect(reply).toMatchObject({ status: 200 });
  return reply.body as T;
}

const timer = () =>
  handle(w.services, {
    method: 'POST',
    path: 'schedule/run',
    key: null,
    scheduleKey: 'made-up-timer-key',
    body: {},
  });

const sentTo = () => dms.map((d) => d.to);
const logged = async () => (await ok<ActivityView>('GET', 'activity')).entries.map((e) => e.text);

/** A weekly raid on Tuesday and its night on January 5, with its signup. */
async function setUp(on = true) {
  await ok('POST', 'settings/discord', {
    eventLink: EVENT,
    channelLink: `https://discord.com/channels/${SERVER}/710000000000000001`,
    siteUrl: 'https://example.com',
  });
  await ok('PUT', 'reminder', { roleId: REMINDER_ROLE, on });
  await w.services.store.put(
    'schedule',
    'guild',
    { raids: [{ weekday: 2, typeId: 'hyjal-summit', on: false, skipped: [] }] },
    null,
  );
  await ok('POST', 'nights', {
    eventLink: EVENT,
    raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
  });
}

beforeEach(() => {
  w = world(ALDO);
  // The sample signup starts at 9 PM Eastern on Tuesday, January 5.
  w.clock = new Date('2027-01-01T12:00:00Z');
  w.services.scheduleKey = 'made-up-timer-key';
  w.services.log = () => {};
  dms = [];
  answer = () => 200;
  const pretend = sampleDiscordBot();
  let to = '';
  bot = {
    call: async (method, path, body) => {
      if (method === 'GET') return pretend.call(method, path);
      const status = answer(path);
      const { recipient_id, content } = body as {
        recipient_id?: string;
        content?: string;
      };
      if (recipient_id) to = recipient_id;
      else if (status === 200) dms.push({ to, text: content ?? '' });
      return status === 200 ? pretend.call(method, path) : { status, text: '{}' };
    },
  };
  w.services.discordBot = bot;
});

it('DMs only those in the role who have not answered, once', async () => {
  await setUp();
  w.clock = SUNDAY_NOON;
  await timer();
  await timer();
  expect(sentTo()).toEqual([discordId(90), discordId(91)]);
  expect(dms[0]?.text).toContain(`https://discord.com/channels/${SERVER}/${EVENT}/${EVENT}`);
  expect((await logged()).join('\n')).toMatch(
    /sent the Sunday reminder for Tue Jan 5 to 2 people; messaged: \w+/,
  );
  expect(dms[0]?.text).toContain("Replies to this message aren't read");
});

it('counts someone added by hand as answered once it is set who they are', async () => {
  await setUp();
  const [night] = await ok<{ id: string }[]>('GET', 'nights');
  await ok('POST', `nights/${night?.id}/signups`, {
    name: 'Newby',
    className: 'Warrior',
    spec: 'Fury',
  });
  const { people } = await ok<DiscordNamesView>('GET', 'discord-names');
  const hand = people.find((p) => p.name === 'Newby');
  await ok('PUT', `discord-names/${hand?.id}`, { member: hand?.likely?.code });
  w.clock = SUNDAY_NOON;
  await timer();
  expect(sentTo()).toEqual([discordId(91)]);
});

it('sends nothing while it is off, on other days or at night', async () => {
  await setUp(false);
  w.clock = SUNDAY_NOON;
  await timer();
  await ok('PUT', 'reminder', { roleId: REMINDER_ROLE, on: true });
  for (const time of ['2027-01-02T17:01:00Z', '2027-01-04T04:30:00Z']) {
    w.clock = new Date(time);
    await timer();
  }
  expect(dms).toEqual([]);
});

it('sends nothing when the signup cannot be read, and does it at the next check', async () => {
  await setUp();
  w.clock = SUNDAY_NOON;
  w.down = true;
  await timer();
  expect(dms).toEqual([]);
  w.down = false;
  await timer();
  expect(dms).toHaveLength(2);
});

it('waits when Discord says to, and names who it cannot reach', async () => {
  await setUp();
  w.clock = SUNDAY_NOON;
  answer = () => 429;
  await timer();
  expect(dms).toEqual([]);
  // Newby takes no DMs. The refusal comes when the message is sent.
  let messages = 0;
  answer = (path) => (path.includes('messages') && messages++ === 0 ? 403 : 200);
  await timer();
  await timer();
  expect(sentTo()).toEqual([discordId(91)]);
  expect((await logged()).join('\n')).toMatch(/to 1 person; messaged: .+; could not reach: Newby/);
});

it('does not try again when a message may have arrived', async () => {
  await setUp();
  w.clock = SUNDAY_NOON;
  answer = (path) => (path.includes('messages') ? 502 : 200);
  await timer();
  answer = () => 200;
  await timer();
  expect(dms).toEqual([]);
});

it('shows officers who would get it, without sending, and saves no Discord IDs', async () => {
  await setUp();
  const preview = await ok<ReminderPreview>('GET', 'reminder');
  expect(preview.people.map((p) => p.name)).toEqual(['Newby', 'Shy']);
  expect(dms).toEqual([]);
  w.clock = SUNDAY_NOON;
  await timer();
  const saved = await w.services.store.list('reminder');
  expect(JSON.stringify(saved)).not.toContain(discordId(90));
});

it('is for officers only', async () => {
  for (const [method, path] of [
    ['GET', 'reminder'],
    ['GET', 'reminder/roles'],
    ['PUT', 'reminder'],
  ] as const) {
    expect((await call(method, path, {}, null)).status).toBe(401);
  }
});

it('never repeats the bot key', async () => {
  const send = (async (_url: string, options: RequestInit) =>
    new Response(JSON.stringify(options.headers))) as typeof fetch;
  const reply = await connectDiscordBot('made-up-bot-key', send)?.call('GET', 'users/@me');
  expect(reply?.text).not.toContain('made-up-bot-key');
});
