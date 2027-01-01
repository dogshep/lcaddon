import { easternDate, MS_OS_LINE, type Night, RAID_TYPES } from '@raid/shared';
import { z } from 'zod';
import { hash } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { eventAddress } from '../imports/raid-helper.ts';
import { buildRaids, newNightId, RaidInput } from '../nights/raids.ts';
import { refresh } from '../nights/refresh.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check, parse, SheetId } from '../shapes.ts';
import { VersionConflict } from '../storage/store.ts';
import { RESERVE } from './loot-line.ts';
import type { Ping } from './ping.ts';
import { createEvent, findEvent, type MadeEvent, Refused, Unsure } from './raid-helper-api.ts';

/** Saved before Raid-Helper is called, so one raid night can never be posted twice. */
export interface Posting {
  state: 'posting' | 'posted' | 'unsure' | 'failed';
  night: Night;
  wantsSheet: boolean;
  triedAt: string;
  /** Why it is not posted, in plain words. */
  reason?: string;
  /** When the schedule last looked at it without success. */
  checkedAt?: string;
}

/** After this long, whoever was posting has stopped. */
const STOPPED_AFTER_MS = 2 * 60_000;
/** A signup can take a moment to show up in Raid-Helper's list. */
const LISTED_AFTER_MS = 60_000;

const PostShape = z.object({
  title: z.string().trim().min(1).max(80),
  startTime: z.iso.datetime(),
  text: z.string().trim().max(1000).default(''),
  raids: z
    .array(RaidInput.omit({ sheetLink: true }))
    .min(1)
    .max(8),
  sheet: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('new'),
      reserveLimit: z.number().int().min(1).max(10),
      discordLogin: z.boolean(),
    }),
    z.object({ kind: z.literal('night'), nightId: z.string().max(64) }),
    z.object({ kind: z.literal('none') }),
  ]),
});
export type Input = z.infer<typeof PostShape>;

/** Every raid on one sheet must be the same kind of raid. */
function raidTypeOf(input: Input) {
  const [typeId, ...others] = new Set(input.raids.map((r) => r.typeId));
  if (others.length > 0) {
    throw new UserError(400, 'One softres.it sheet only covers one kind of raid');
  }
  return RAID_TYPES.find((t) => t.id === typeId);
}

async function sharedSheet(s: Services, input: Input): Promise<string | null> {
  if (input.sheet.kind !== 'night') return null;
  const typeId = raidTypeOf(input)?.id;
  const other = (await s.store.get<Night>('night', input.sheet.nightId))?.value;
  const sheetId = other?.raids
    .filter((r) => r.typeId === typeId)
    .map((r) => r.sheetId ?? r.sheetAside)
    .find(Boolean);
  if (!sheetId) throw new UserError(400, 'That raid night has no sheet for this raid');
  return sheetId;
}

async function finish(s: Job, id: string, posting: Posting, made: MadeEvent) {
  let { sheetId } = made;
  if (posting.wantsSheet && !sheetId) {
    // The sheet can be ready a moment after the signup.
    const text = await s.get(eventAddress(made.eventId)).catch(() => '');
    sheetId = parse(z.object({ softresId: SheetId }), text)?.softresId ?? null;
  }
  const night: Night = {
    ...posting.night,
    eventId: made.eventId,
    raids: posting.night.raids.map((r) => ({ ...r, sheetId: sheetId ?? r.sheetId })),
    ...(posting.wantsSheet && !sheetId && { sheetMissing: true }),
  };
  try {
    await s.store.put('night', night.id, night, null);
    s.did('posted the signup in Discord', night);
  } catch (error) {
    // Another officer finished the same recovery first.
    if (!(error instanceof VersionConflict)) throw error;
  }
  await mark(s, id, { ...posting, state: 'posted', reason: undefined });
  await refresh(s, night.id, true);
  return { id: night.id };
}

async function mark(s: Services, id: string, posting: Posting) {
  const saved = await s.store.get<Posting>('posting', id);
  await s.store.put('posting', id, posting, saved?.version ?? null);
}

/** Where to post, once the one-time setup is done. */
export async function setupOf(s: Services) {
  const settings = await settingsOf(s);
  if (!s.raidHelper) throw new UserError(409, 'The Raid-Helper key is not saved in Azure yet');
  if (!settings.discord) throw new UserError(409, 'Choose a Discord channel in Settings first');
  return { settings, raidHelper: s.raidHelper, discord: settings.discord };
}

export async function postNight(s: Job, body: unknown): Promise<{ id: string }> {
  const input = check(PostShape, body);
  const { discord } = await setupOf(s);
  // The same raid at the same time in the same channel is the same night, whoever presses Create.
  const id = hash(
    JSON.stringify([
      discord.channelId,
      new Date(input.startTime).toISOString(),
      input.title.toLowerCase(),
    ]),
  );
  return postOnce(s, id, input);
}

/** Whether both nights are the same kind of raid on the same day. */
export const sameRaidDay = (a: Night, b: Night) =>
  easternDate(a.startTime) === easternDate(b.startTime) &&
  a.raids.some((r) => b.raids.some((other) => other.typeId === r.typeId));

/**
 * Finds out what became of an earlier try. Returns its night if the signup was posted,
 * null if it certainly was not, and throws while nobody can tell.
 */
export async function settle(s: Job, id: string, posting: Posting) {
  const { state, night, triedAt } = posting;
  if (state === 'posted') return { id: night.id };
  if (state === 'failed') return null;
  const { raidHelper, discord } = await setupOf(s);
  const age = s.now().getTime() - new Date(triedAt).getTime();
  if (state === 'posting' && age < STOPPED_AFTER_MS) throw busy();
  const made = await findEvent(raidHelper, discord.serverId, night).catch((error) => {
    throw error instanceof Unsure ? unsure(error) : error;
  });
  if (made) return finish(s, id, posting, made);
  if (age < LISTED_AFTER_MS) {
    throw new UserError(409, 'Raid-Helper does not list the signup yet. Try again in a minute');
  }
  return null;
}

/** `id` names this night's posting. However often this is called with it, one signup is posted. */
export async function postOnce(
  s: Job,
  id: string,
  input: Input,
  { channelId, ping }: { channelId?: string; ping?: Ping } = {},
): Promise<{ id: string }> {
  const { settings, raidHelper, discord } = await setupOf(s);
  if (new Date(input.startTime) <= s.now()) {
    throw new UserError(400, 'Choose a start time in the future');
  }
  const newSheet = input.sheet.kind === 'new' ? input.sheet : null;
  const sheetName = newSheet && raidTypeOf(input)?.softres;
  const shared = await sharedSheet(s, input);
  const raids = buildRaids(input.raids, input.startTime, settings).map((r) => ({
    ...r,
    sheetId: shared,
  }));

  const saved = await s.store.get<Posting>('posting', id);
  let nightId = saved?.value.night.id ?? newNightId();
  if (saved) {
    const earlier = await settle(s, id, saved.value);
    // An officer may post again after deleting the night.
    if (earlier && (await s.store.get('night', earlier.id))) return earlier;
    if (earlier) nightId = newNightId();
  }

  const posting: Posting = {
    state: 'posting',
    night: {
      id: nightId,
      title: input.title,
      startTime: input.startTime,
      eventId: null,
      status: 'open',
      raids,
      ...(input.sheet.kind === 'none' && { msOs: true }),
    },
    wantsSheet: newSheet !== null,
    triedAt: s.now().toISOString(),
  };
  try {
    await s.store.put('posting', id, posting, saved?.version ?? null);
  } catch (error) {
    throw error instanceof VersionConflict ? busy() : error;
  }
  // The button and the schedule can reach the same raid at the same moment.
  const others = await s.store.list<Posting>('posting');
  if (
    others.some(
      ({ id: other, value }) =>
        other !== id &&
        value.state === 'posting' &&
        s.now().getTime() - new Date(value.triedAt).getTime() < STOPPED_AFTER_MS &&
        sameRaidDay(value.night, posting.night),
    )
  ) {
    await mark(s, id, { ...posting, state: 'failed', reason: busy().message });
    throw busy();
  }

  const sheetLink = shared ? `https://softres.it/raid/${shared}` : sheetName ? '{softres}' : null;
  const loot = sheetLink ? `${RESERVE}${sheetLink}` : posting.night.msOs ? MS_OS_LINE : null;
  const description = [input.text, loot, `See the raids: ${discord.siteUrl}/night/${nightId}`]
    .filter(Boolean)
    .join('\n');
  const mentions = await ping?.claim();
  let made: MadeEvent;
  try {
    made = await createEvent(raidHelper, {
      ...discord,
      ...(channelId && { channelId }),
      mentions,
      title: input.title,
      description,
      startTime: input.startTime,
      sheet: newSheet && sheetName ? { ...newSheet, raid: sheetName } : null,
    });
  } catch (error) {
    if (error instanceof Refused) {
      await ping?.release();
      const reason = `${error.message}. Nothing was posted`;
      await mark(s, id, { ...posting, state: 'failed', reason });
      throw new UserError(502, reason);
    }
    if (error instanceof Unsure) {
      await mark(s, id, { ...posting, state: 'unsure', reason: error.message });
      throw unsure(error);
    }
    throw error;
  }
  return finish(s, id, posting, made);
}

const busy = () =>
  new UserError(409, 'This raid night is already being created. Look for it on the list shortly');

const unsure = (error: Unsure) =>
  new UserError(
    502,
    `${error.message}, so the signup may already be in Discord. Wait a minute, change nothing here and try again. The planner looks for it before posting`,
  );
