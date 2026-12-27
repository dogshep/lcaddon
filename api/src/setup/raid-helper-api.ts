import { z } from 'zod';

const SITE = 'https://raid-helper.xyz/api/v4';
const TIMEOUT_MS = 30_000;

export interface Reply {
  status: number;
  text: string;
}

/** Calls Raid-Helper with the server's key. Throws if no reply came back. */
export type RaidHelper = (
  method: 'GET' | 'POST',
  path: string,
  options?: { headers?: Record<string, string>; body?: unknown },
) => Promise<Reply>;

/** Raid-Helper said no, so nothing was posted. */
export class Refused extends Error {}
/** Raid-Helper may or may not have posted the signup. */
export class Unsure extends Error {}

export function connectRaidHelper(
  key: string | undefined,
  send: typeof fetch = fetch,
): RaidHelper | null {
  const secret = key?.trim();
  if (!secret) return null;
  return async (method, path, { headers, body } = {}) => {
    const response = await send(`${SITE}/${path}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        ...headers,
        authorization: secret,
        'content-type': 'application/json; charset=utf-8',
        'user-agent': 'guild-raid-planner',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // Officers see parts of the reply, so make sure it can never repeat the key.
    return { status: response.status, text: (await response.text()).replaceAll(secret, '[key]') };
  };
}

export const channelLink = (at: { serverId: string; channelId: string }) =>
  `https://discord.com/channels/${at.serverId}/${at.channelId}`;

export interface NewEvent {
  serverId: string;
  channelId: string;
  leaderId: string;
  templateId: string;
  title: string;
  description: string;
  startTime: string;
  sheet: { raid: string; reserveLimit: number; discordLogin: boolean } | null;
}

export interface MadeEvent {
  eventId: string;
  sheetId: string | null;
}

const DiscordId = z.string().regex(/^\d{17,20}$/);
const SheetId = z
  .string()
  .regex(/^[A-Za-z0-9]{5,16}$/)
  .nullish()
  .catch(null);

const seconds = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

function parse<T>(shape: z.ZodType<T>, text: string): T | null {
  try {
    return shape.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

const Explained = z.object({
  reason: z.string().optional().catch(undefined),
  message: z.string().optional().catch(undefined),
  error: z.string().optional().catch(undefined),
  status: z.string().optional().catch(undefined),
});

function whyRefused({ status, text }: Reply): string {
  if (status === 401) return 'Raid-Helper did not accept the key saved in Azure';
  if (status === 429) return 'Raid-Helper is getting too many requests. Try again in a few minutes';
  const said = parse(Explained, text);
  const reason = said?.reason ?? said?.message ?? said?.error ?? said?.status;
  return `Raid-Helper refused with error ${status}${reason ? `: ${reason.slice(0, 200)}` : ''}`;
}

const Created = z.object({ event: z.object({ id: DiscordId, softresId: SheetId }) });

/** Posts one signup, together with its softres.it sheet if asked. Never call this twice for one night. */
export async function createEvent(call: RaidHelper, event: NewEvent): Promise<MadeEvent> {
  const start = String(seconds(event.startTime));
  let reply: Reply;
  try {
    reply = await call('POST', `servers/${event.serverId}/channels/${event.channelId}/event`, {
      body: {
        leaderId: event.leaderId,
        templateId: event.templateId,
        date: start,
        time: start,
        title: event.title,
        description: event.description,
        ...(event.sheet && {
          softres: {
            instance: event.sheet.raid,
            faction: 'Horde',
            resLimitPerCharacter: event.sheet.reserveLimit,
            discordProtection: event.sheet.discordLogin,
            hideReserves: false,
            botBehaviour: 'none',
          },
        }),
      },
    });
  } catch {
    throw new Unsure('Raid-Helper did not answer');
  }
  if (reply.status >= 400 && reply.status < 500) throw new Refused(whyRefused(reply));
  const made = reply.status < 300 ? parse(Created, reply.text) : null;
  if (!made) throw new Unsure(whyRefused(reply));
  return { eventId: made.event.id, sheetId: made.event.softresId ?? null };
}

const Listed = z.object({
  postedEvents: z.array(
    z.object({
      id: DiscordId,
      description: z.string().optional(),
      startTime: z.number(),
      softresId: SheetId,
    }),
  ),
});
const Detail = z.object({ description: z.string().catch(''), softresId: SheetId });

/** Looks for a signup that links to this raid night. Throws `Unsure` if it cannot tell. */
export async function findEvent(
  call: RaidHelper,
  serverId: string,
  night: { id: string; startTime: string },
): Promise<MadeEvent | null> {
  const start = seconds(night.startTime);
  const cannotTell = () => new Unsure('Raid-Helper could not list its signups');
  const read = async <T>(shape: z.ZodType<T>, path: string, headers = {}) => {
    const reply = await call('GET', path, { headers }).catch(() => null);
    const data = reply?.status === 200 ? parse(shape, reply.text) : null;
    if (!data) throw cannotTell();
    return data;
  };
  const { postedEvents } = await read(Listed, `servers/${serverId}/events`, {
    StartTimeFilter: String(start - 60),
    EndTimeFilter: String(start + 60),
  });
  for (const event of postedEvents.filter((e) => e.startTime === start)) {
    const { description, softresId } =
      event.description === undefined ? await read(Detail, `events/${event.id}`) : event;
    if (description?.includes(`/night/${night.id}`)) {
      return { eventId: event.id, sheetId: softresId ?? event.softresId ?? null };
    }
  }
  return null;
}
