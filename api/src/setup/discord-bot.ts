import { z } from 'zod';
import { UserError } from '../errors.ts';
import { DiscordId, parse } from '../shapes.ts';
import type { Reply } from './raid-helper-api.ts';

const TIMEOUT_MS = 10_000;
const PAGE = 1000;
/** Far more than one guild's server holds, so a strange answer can't loop forever. */
const MOST_PAGES = 10;

/** The bot whose key is saved in Azure. It reads the server's roles and members, and sends DMs. */
export interface DiscordBot {
  /** Throws if no reply came back. */
  call: (method: 'GET' | 'POST', path: string, body?: unknown) => Promise<Reply>;
}

/** Null while no key is saved. */
export function connectDiscordBot(
  key: string | undefined,
  send: typeof fetch = fetch,
): DiscordBot | null {
  const secret = key?.trim();
  if (!secret) return null;
  return {
    call: async (method, path, body) => {
      const response = await send(`https://discord.com/api/v10/${path}`, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          authorization: `Bot ${secret}`,
          'content-type': 'application/json',
          'user-agent': 'guild-raid-planner',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      // Officers see parts of the reply, so make sure it can never repeat the key.
      return { status: response.status, text: (await response.text()).replaceAll(secret, '[key]') };
    },
  };
}

async function read<T>(bot: DiscordBot, path: string, shape: z.ZodType<T>): Promise<T> {
  const reply = await bot.call('GET', path).catch(() => {
    throw new UserError(502, 'Discord did not answer. Try again in a minute');
  });
  const problem = {
    401: 'Discord did not accept the bot key saved in Azure',
    403: 'Discord did not let the bot look. Turn on Server Members Intent for it',
    404: 'The bot is not in your Discord server yet. Invite it first',
    429: 'Discord is getting too many requests. Try again in a minute',
  }[reply.status];
  if (problem) throw new UserError(502, problem);
  const data = reply.status < 300 ? parse(shape, reply.text) : null;
  if (data === null) throw new UserError(502, `Discord answered with error ${reply.status}`);
  return data;
}

const Role = z.object({ id: DiscordId, name: z.string(), position: z.number() });

/** The server's roles, highest first. */
export async function roles(bot: DiscordBot, serverId: string) {
  const all = await read(bot, `guilds/${serverId}/roles`, z.array(Role));
  return (
    all
      // The role with the server's ID is @everyone.
      .filter((r) => r.id !== serverId)
      .sort((a, b) => b.position - a.position)
      .map(({ id, name }) => ({ id, name }))
  );
}

const Member = z.object({
  user: z.object({
    id: DiscordId,
    bot: z.boolean().optional(),
    username: z.string(),
    global_name: z.string().nullish(),
  }),
  nick: z.string().nullish(),
  roles: z.array(DiscordId),
});

export interface Member {
  id: string;
  /** As the server shows them. */
  name: string;
}

/** Everyone in the server. Bots are left out. */
export async function allMembers(bot: DiscordBot, serverId: string) {
  const found: z.infer<typeof Member>[] = [];
  let after = '0';
  for (let page = 0; page < MOST_PAGES; page++) {
    const path = `guilds/${serverId}/members?limit=${PAGE}&after=${after}`;
    const batch = await read(bot, path, z.array(Member));
    found.push(...batch.filter((m) => !m.user.bot));
    const last = batch.at(-1);
    if (batch.length < PAGE || !last) break;
    after = last.user.id;
  }
  return found.map(({ user, nick, roles }) => {
    const name = nick ?? user.global_name ?? user.username;
    const also = [user.global_name, user.username].filter((x) => !!x && x !== name) as string[];
    return { id: user.id, name, also, roles };
  });
}

/** The people who have the role. Bots are left out. */
export async function membersWith(bot: DiscordBot, serverId: string, roleId: string) {
  const all = await allMembers(bot, serverId);
  return all.filter((m) => m.roles.includes(roleId)).map(({ id, name }): Member => ({ id, name }));
}

/**
 * What became of a DM. "unreachable" means it certainly did not arrive and trying again is no use,
 * "later" that it certainly did not arrive and may work later, and "unsure" that it may have.
 */
export type Sent = 'sent' | 'unreachable' | 'later' | 'unsure';

export async function sendDm(bot: DiscordBot, userId: string, content: string): Promise<Sent> {
  const opened = await bot
    .call('POST', 'users/@me/channels', { recipient_id: userId })
    .catch(() => null);
  // Nothing can have arrived before the message itself is sent.
  if (!opened || opened.status === 429 || opened.status === 401 || opened.status >= 500) {
    return 'later';
  }
  const channel = opened.status < 300 ? parse(z.object({ id: DiscordId }), opened.text) : null;
  if (!channel) return 'unreachable';
  const reply = await bot
    .call('POST', `channels/${channel.id}/messages`, {
      content,
      allowed_mentions: { parse: [] },
    })
    .catch(() => null);
  if (!reply || reply.status >= 500) return 'unsure';
  if (reply.status === 429 || reply.status === 401) return 'later';
  return reply.status < 300 ? 'sent' : 'unreachable';
}
