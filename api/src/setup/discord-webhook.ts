import type { RosterPost } from '@raid/shared';
import type { Reply } from './raid-helper-api.ts';

const TIMEOUT_MS = 15_000;

/** The Discord webhook saved in Azure. Its address is a secret, so only this file knows it. */
export interface DiscordWebhook {
  id: string;
  /** `path` continues the webhook's address. Throws if no reply came back. */
  call: (method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) => Promise<Reply>;
}

/** Null while no usable address is saved. */
export function connectDiscordWebhook(
  address: string | undefined,
  send: typeof fetch = fetch,
): DiscordWebhook | null {
  const [, id, token] =
    address
      ?.trim()
      .match(
        /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{17,20})\/([\w-]+)\/?$/,
      ) ?? [];
  if (!id || !token) return null;
  return {
    id,
    call: async (method, path, body) => {
      const response = await send(`https://discord.com/api/v10/webhooks/${id}/${token}${path}`, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'content-type': 'application/json', 'user-agent': 'guild-raid-planner' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      // Officers see parts of the reply, so make sure it can never repeat the secret.
      return {
        status: response.status,
        text: (await response.text()).replaceAll(token, '[secret]'),
      };
    },
  };
}

const SUPPRESS_NOTIFICATIONS = 1 << 12;
/** Discord counts every title, name and text in the message together. */
const MAX_EMBED_TEXT = 6000;
/** The yellow of the guild's sign, as on the site. */
const COLOR = 0xffd75e;

/** Shows a name exactly as typed, so it cannot mention anyone, add a link or change the layout. */
const plain = (text: string) => text.replace(/\s+/g, ' ').replace(/[\\*_~|`[\]<>@:]/g, '\\$&');

function embedsFor(post: RosterPost, withSpecs: boolean) {
  return post.raids.map((raid) => ({
    title: plain(raid.name),
    description: [raid.about, raid.pugs && `Open for pugs: ${raid.pugs}`]
      .filter(Boolean)
      .join('\n'),
    color: COLOR,
    fields: raid.groups.map((group) => ({
      name: group.name,
      value: [
        ...group.people.map(
          ({ name, spec }) => `**${plain(name)}**${withSpecs && spec ? ` ${plain(spec)}` : ''}`,
        ),
        ...(group.open > 0 ? [`${group.open} open`] : []),
      ].join('\n'),
      inline: true,
    })),
  }));
}

const lengthOf = (embeds: ReturnType<typeof embedsFor>) =>
  embeds
    .flatMap((e) => [e.title, e.description, ...e.fields.flatMap((f) => [f.name, f.value])])
    .reduce((sum, text) => sum + text.length, 0);

/** The message as Discord wants it, or null if it is too long even without specs. */
export function messageFor(post: RosterPost, link: string) {
  const embeds = [true, false]
    .map((withSpecs) => embedsFor(post, withSpecs))
    .find((e) => lengthOf(e) <= MAX_EMBED_TEXT);
  return embeds
    ? {
        content: `**Rosters for ${plain(post.title)}**\n${post.status} Find your raid: <${link}>`,
        embeds,
        // Nobody is pinged, whatever a name or title contains.
        allowed_mentions: { parse: [] },
      }
    : null;
}

/** For a new message only: it arrives without a sound or a pop-up. */
export const QUIET = { flags: SUPPRESS_NOTIFICATIONS };
