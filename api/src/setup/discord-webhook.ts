import { type JobsPost, jobsWords, type RosterPost, rosterWords } from '@raid/shared';
import type { Reply } from './raid-helper-api.ts';

const TIMEOUT_MS = 15_000;

/** The Discord webhook saved in Azure. Its address is a secret, so only this file knows it. */
export interface DiscordWebhook {
  id: string;
  /** `path` continues the webhook's address. Throws if no reply came back. */
  call: (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
    picture?: Uint8Array,
  ) => Promise<Reply>;
}

function withPicture(body: unknown, picture: Uint8Array) {
  const form = new FormData();
  const [about] = (body as { attachments?: { filename: string }[] }).attachments ?? [];
  form.set('payload_json', JSON.stringify(body));
  form.set(
    'files[0]',
    new Blob([new Uint8Array(picture)], { type: 'image/png' }),
    about?.filename ?? PICTURE,
  );
  return form;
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
    call: async (method, path, body, picture) => {
      const response = await send(`https://discord.com/api/v10/webhooks/${id}/${token}${path}`, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          ...(picture ? {} : { 'content-type': 'application/json' }),
          'user-agent': 'guild-raid-planner',
        },
        body: picture
          ? withPicture(body, picture)
          : body === undefined
            ? undefined
            : JSON.stringify(body),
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
/** The longest description Discord takes for a picture. */
const MAX_WORDS = 1024;
const PICTURE = 'rosters.png';

/** Shows a title exactly as typed, so it cannot mention anyone, add a link or change the layout. */
const plain = (text: string) => text.replace(/\s+/g, ' ').replace(/[\\*_~|`[\]<>@:]/g, '\\$&');

/** Everything in the message but the picture itself. */
export function messageFor(post: RosterPost, link: string) {
  const links = [
    ...(post.loot ? [post.loot] : []),
    ...post.sheets.map(
      ({ url, raids }) =>
        `[Pick or change your soft reserves${raids ? ` (${plain(raids)})` : ''}](<${url}>)`,
    ),
    `[Open the raid page](<${link}>)`,
  ];
  return {
    content: [`**${plain(post.title)}**`, post.status, ...links].join('\n'),
    // An update must take out what an earlier version of the post had.
    embeds: [],
    attachments: [{ id: 0, filename: PICTURE, description: rosterWords(post).slice(0, MAX_WORDS) }],
    // Nobody is pinged, whatever a title contains.
    allowed_mentions: { parse: [] },
  };
}

/** Says how old the post is, which Discord shows in each reader's own time. */
export const withUpdateTime = <T extends { content: string }>(message: T, now: Date): T => ({
  ...message,
  content: `${message.content}\nLast updated <t:${Math.floor(now.getTime() / 1000)}:f>`,
});

/** The jobs are their own message, because Discord shrinks tall pictures. */
export function jobsMessageFor(post: JobsPost, link: string) {
  return {
    content: `**Boss jobs for ${plain(post.title)}**\nType your name on [the raid page](<${link}>) to see only yours.`,
    embeds: [],
    attachments: [
      { id: 0, filename: 'jobs.png', description: jobsWords(post).slice(0, MAX_WORDS) },
    ],
    allowed_mentions: { parse: [] },
  };
}

/** For a new message only: it arrives without a sound or a pop-up. */
export const QUIET = { flags: SUPPRESS_NOTIFICATIONS };
