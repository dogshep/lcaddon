import {
  type EarlierRosters,
  jobsPost,
  type Night,
  type NightView,
  nightLabel,
  pastRosters,
  placedIds,
  rosterPost,
  rosterWords,
} from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { eventAddress } from '../imports/raid-helper.ts';
import { earlierNights } from '../nights/earlier.ts';
import { getNight } from '../nights/records.ts';
import { refresh } from '../nights/refresh.ts';
import { view } from '../nights/view.ts';
import type { Job, Services } from '../services.ts';
import { check, DiscordId, parse } from '../shapes.ts';
import { update, VersionConflict } from '../storage/store.ts';
import { type DiscordWebhook, QUIET, withUpdateTime } from './discord-webhook.ts';
import { channelLink, type Reply } from './raid-helper-api.ts';
import { jobsMessageOf, messageOf, type PostRecord, postState } from './roster-message.ts';
import { drawJobs, drawRosters } from './roster-picture.ts';

const BUSY_MS = 60_000;

const PostShape = z.object({
  nightVersion: z.string(),
  rostersVersion: z.string().nullable(),
  /** The save of each raid's jobs that the preview showed. */
  jobs: z.record(z.string(), z.number()).default({}),
  siteUrl: z.string().regex(/^https?:\/\/[a-z0-9.:-]+$/i),
});

const WebhookInfo = z.object({ channel_id: DiscordId, guild_id: DiscordId });
const Message = z.object({ id: DiscordId, channel_id: DiscordId });
const Problem = z.object({ code: z.number().catch(0), message: z.string().catch('') });
const SignupPlace = z.object({ channelId: DiscordId });

/** Discord's own numbers for what went wrong. */
const UNKNOWN_CHANNEL = 10003;
const UNKNOWN_MESSAGE = 10008;
const UNKNOWN_WEBHOOK = 10015;
const BAD_WEBHOOK_TOKEN = 50027;
const THREAD_CLOSED = 50083;
const FORUM_NEEDS_THREAD = 220001;

const codeOf = (reply: Reply) =>
  reply.status < 300 ? null : (parse(Problem, reply.text)?.code ?? 0);

function refused(reply: Reply): UserError {
  const code = codeOf(reply);
  const say = (text: string) => new UserError(502, text);
  if (code === UNKNOWN_WEBHOOK || code === BAD_WEBHOOK_TOKEN) {
    return say('The Discord webhook no longer exists. Make a new one and save it in Azure');
  }
  if (code === UNKNOWN_CHANNEL) {
    return say(
      "The Discord webhook can't reach this night's signup. Its channel must be the forum or channel the signup is in",
    );
  }
  if (code === THREAD_CLOSED) {
    return say('Discord has closed the thread. Write anything in it to reopen it, then try again');
  }
  if (reply.status === 429) {
    return say('Discord is getting too many requests. Try again in a minute');
  }
  const why = parse(Problem, reply.text)?.message;
  return say(`Discord refused with error ${reply.status}${why ? `: ${why.slice(0, 200)}` : ''}`);
}

/** The channel or thread the signup is in. In a forum, each signup is its own thread. */
async function signupPlace(s: Services, eventId: string): Promise<string> {
  const text = await s.get(eventAddress(eventId));
  const place = parse(SignupPlace, text);
  if (!place) throw new UserError(502, 'Raid-Helper did not say where the signup is');
  return place.channelId;
}

async function sendOnce(
  discord: DiscordWebhook,
  thread: string,
  message: object,
  picture: Uint8Array,
): Promise<Reply> {
  const reply = await discord
    .call('POST', `?wait=true${thread}`, { ...message, ...QUIET }, picture)
    .catch(() => null);
  if (!reply || reply.status >= 500) {
    throw new UserError(
      502,
      'Discord did not confirm the post, so it may be there already. Look before you try again, and delete it if it is',
    );
  }
  return reply;
}

async function sendNew(
  s: Services,
  discord: DiscordWebhook,
  data: NightView,
  message: object,
  picture: Uint8Array,
) {
  const noAnswer = () => new UserError(502, 'Discord did not answer. Try again in a minute');
  const info = await discord.call('GET', '').catch(() => {
    throw noAnswer();
  });
  if (info.status >= 300) throw refused(info);
  const home = parse(WebhookInfo, info.text);
  if (!home) throw noAnswer();

  const { night } = data;
  const place = night.eventId ? await signupPlace(s, night.eventId) : home.channel_id;
  const thread = place === home.channel_id ? '' : `&thread_id=${place}`;
  const send = (extra: object = {}) => sendOnce(discord, thread, { ...message, ...extra }, picture);
  let reply = await send();
  // Without a signup there is no thread yet, and a forum only takes posts in threads.
  if (!thread && codeOf(reply) === FORUM_NEEDS_THREAD) {
    reply = await send({ thread_name: nightLabel(night) });
  }
  if (reply.status >= 300) throw refused(reply);
  const made = parse(Message, reply.text);
  if (!made) throw new UserError(502, 'Discord sent data this tool does not understand');
  return {
    messageId: made.id,
    threadId: made.channel_id === home.channel_id ? null : made.channel_id,
    link: `${channelLink({ serverId: home.guild_id, channelId: made.channel_id })}/${made.id}`,
  };
}

/** Changes the earlier message. Returns false if someone deleted it in Discord. */
async function changeOld(
  discord: DiscordWebhook,
  sent: { messageId: string; threadId: string | null },
  message: object,
  picture: Uint8Array,
): Promise<boolean> {
  const thread = sent.threadId ? `?thread_id=${sent.threadId}` : '';
  const reply = await discord
    .call('PATCH', `/messages/${sent.messageId}${thread}`, message, picture)
    .catch(() => {
      throw new UserError(502, 'Discord did not answer. Try again in a minute');
    });
  const code = codeOf(reply);
  if (code === UNKNOWN_MESSAGE || code === UNKNOWN_CHANNEL) return false;
  if (code !== null) throw refused(reply);
  return true;
}

type Sent = NonNullable<PostRecord['sent']>;

/** Posts, changes or takes away the jobs, which go right after the rosters. */
async function postJobs(
  s: Services,
  discord: DiscordWebhook,
  place: Pick<Sent, 'threadId'>,
  old: Sent['jobs'],
  jobs: ReturnType<typeof jobsMessageOf>,
): Promise<Sent['jobs']> {
  if (!jobs) {
    if (!old) return null;
    const thread = place.threadId ? `?thread_id=${place.threadId}` : '';
    const reply = await discord
      .call('DELETE', `/messages/${old.messageId}${thread}`)
      .catch(() => null);
    if (!reply) throw new UserError(502, 'Discord did not answer');
    const code = codeOf(reply);
    if (code !== null && code !== UNKNOWN_MESSAGE && code !== UNKNOWN_CHANNEL) throw refused(reply);
    return null;
  }
  const { post, message, print } = jobs;
  const picture = await drawJobs(post, s.icons);
  if (old && (await changeOld(discord, { ...place, ...old }, message, picture))) {
    return { messageId: old.messageId, print };
  }
  const thread = place.threadId ? `&thread_id=${place.threadId}` : '';
  const reply = await sendOnce(discord, thread, message, picture);
  if (reply.status >= 300) throw refused(reply);
  const made = parse(Message, reply.text);
  if (!made) throw new UserError(502, 'Discord sent data this tool does not understand');
  return { messageId: made.id, print };
}

const base64 = (picture: Uint8Array) => Buffer.from(picture).toString('base64');

/** The pictures an officer checks before posting them. */
export async function previewRosters(
  s: Services,
  id: string,
): Promise<{ png: string; jobsPng: string | null }> {
  const data = await view(s, id, false);
  const jobs = jobsPost(data);
  return {
    png: base64(await drawRosters(rosterPost(data), s.icons)),
    jobsPng: jobs && base64(await drawJobs(jobs, s.icons)),
  };
}

const EARLIER_SHOWN = 2;

/** The last rosters before this night, oldest first. */
export async function earlierRosters(s: Services, id: string): Promise<EarlierRosters[]> {
  const { value: night } = await getNight(s, id);
  const nights = (await s.store.list<Night>('night')).map((x) => x.value);
  const found = (await earlierNights(s, night, nights, EARLIER_SHOWN)).reverse();
  return Promise.all(
    found.map(async (earlier) => {
      const data = await view(s, earlier.id, false);
      const post = pastRosters(data);
      const placed = placedIds(data.rosters);
      const png = await drawRosters(post, s.icons).then(base64, (error) => {
        // The names and the other picture are still useful.
        s.log(error);
        return null;
      });
      return {
        id: earlier.id,
        title: earlier.title,
        startTime: earlier.startTime,
        png,
        words: rosterWords(post),
        people: [...data.signups, ...data.gone].filter((p) => placed.has(p.id)),
      };
    }),
  );
}

/** Posts the saved rosters beside the night's signup, or updates the post made earlier. */
export async function postRosters(s: Job, id: string, body: unknown) {
  const input = check(PostShape, body);
  const { discord } = s;
  if (!discord) throw new UserError(400, 'The Discord webhook is not saved in Azure yet');
  const data = await view(s, id, false);
  if (data.night.status === 'finished') throw new UserError(400, 'This night is finished');
  // Post only what the officer saw in the preview.
  if (data.nightVersion !== input.nightVersion || data.rostersVersion !== input.rostersVersion) {
    throw new VersionConflict();
  }
  const raidIds = new Set([...Object.keys(data.jobs), ...Object.keys(input.jobs)]);
  for (const raidId of raidIds) {
    if (!data.jobsFailed && data.jobs[raidId]?.version !== input.jobs[raidId]) {
      throw new VersionConflict();
    }
  }
  if (placedIds(data.rosters).size === 0) throw new UserError(400, 'Save the rosters first');
  await publish(s, discord, data, input.siteUrl);
}

/** With `onlyChange`, a post that someone deleted in Discord stays deleted. */
async function publish(
  s: Job,
  discord: DiscordWebhook,
  data: NightView,
  siteUrl: string,
  onlyChange = false,
) {
  const { id } = data.night;
  const { post, message: words, print } = messageOf(data, siteUrl);
  const message = withUpdateTime(words, s.now());
  const picture = await drawRosters(post, s.icons);
  const jobs = jobsMessageOf(data, siteUrl);

  const record = await s.store.get<PostRecord>('roster-post', id);
  const busy = new UserError(400, 'These rosters are being posted right now. Try again shortly');
  const now = s.now();
  if (record?.value.busyUntil && new Date(record.value.busyUntil) > now) throw busy;
  let sent = record?.value.sent ?? null;
  // Saved first, so two officers pressing the button make one post.
  const version = await s.store
    .put<PostRecord>(
      'roster-post',
      id,
      { sent, busyUntil: new Date(now.getTime() + BUSY_MS).toISOString() },
      record?.version ?? null,
    )
    .catch((error) => {
      throw error instanceof VersionConflict ? busy : error;
    });
  try {
    const updated =
      sent?.webhookId === discord.id && (await changeOld(discord, sent, message, picture))
        ? sent
        : null;
    if (!updated && onlyChange) return;
    const oldJobs = sent?.webhookId === discord.id ? sent.jobs : null;
    const place = updated ?? (await sendNew(s, discord, data, message, picture));
    sent = {
      webhookId: discord.id,
      messageId: place.messageId,
      threadId: place.threadId,
      link: place.link,
      at: now.toISOString(),
      print,
      siteUrl,
      jobs: oldJobs,
    };
    s.did(updated ? 'updated the rosters in Discord' : 'posted the rosters in Discord', data.night);
    if (data.jobsFailed) {
      throw new UserError(502, 'The rosters are in Discord, but the boss jobs could not be read');
    }
    // The rosters are saved as posted even if this part fails, so trying again makes no second post.
    sent.jobs = await postJobs(s, discord, place, oldJobs, jobs).catch((error) => {
      if (!(error instanceof UserError)) throw error;
      throw new UserError(
        error.status,
        `The rosters are in Discord, but the boss jobs are not up to date. ${error.message}`,
      );
    });
  } finally {
    await s.store.put<PostRecord>('roster-post', id, { sent, busyUntil: null }, version);
  }
}

const MINUTE_MS = 60_000;
/** When a post updates itself, in minutes before the raid. */
const UPDATE_BEFORE = [120, 60, 15];

/** The last of those times that has passed, or null if none has or the raid has begun. */
function lastUpdateTime(startTime: string, now: Date): string | null {
  const start = new Date(startTime).getTime();
  const passed = UPDATE_BEFORE.map((m) => start - m * MINUTE_MS).filter((t) => t <= now.getTime());
  return passed.length > 0 && now.getTime() < start
    ? new Date(Math.max(...passed)).toISOString()
    : null;
}

/** Brings the posts of raids that start soon up to date. It never makes a first post. */
export async function updatePosts(s: Job) {
  const { discord } = s;
  if (!discord) return;
  const nights = await s.store.list<Night>('night');
  for (const { id, value: night } of nights) {
    const time = night.status === 'finished' ? null : lastUpdateTime(night.startTime, s.now());
    if (!time) continue;
    // One night's problem must not stop the others. The next check tries again.
    await updatePost(s, discord, id, time).catch(s.log);
  }
}

/** Brings the night's post up to date, if there is one that says something else. */
export async function updateSent(s: Job, id: string) {
  const { discord } = s;
  const sent = (await s.store.get<PostRecord>('roster-post', id))?.value.sent;
  if (!discord || sent?.webhookId !== discord.id) return;
  const data = await view(s, id, false);
  if (placedIds(data.rosters).size > 0 && (await postState(s, data)).sent?.changed) {
    await publish(s, discord, data, sent.siteUrl, true);
  }
}

async function updatePost(s: Job, discord: DiscordWebhook, id: string, time: string) {
  const record = (await s.store.get<PostRecord>('roster-post', id))?.value;
  const sent = record?.sent;
  if (!sent || sent.webhookId !== discord.id) return;
  if (sent.at >= time || (record.checkedAt ?? '') >= time) return;
  await refresh(s, id, true);
  await updateSent(s, id);
  const checkedAt = s.now().toISOString();
  await update<PostRecord>(s.store, 'roster-post', id, { sent, busyUntil: null }, (r) => ({
    ...r,
    checkedAt,
  }));
}
