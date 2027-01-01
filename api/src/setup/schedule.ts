import {
  easternDate,
  type Night,
  RAID_TYPES,
  type RaidDate,
  raidDates,
  type ScheduledDate,
  type ScheduleView,
  sharesSheet,
  shortDate,
  WEEKDAYS,
  type WeeklyRaid,
} from '@raid/shared';
import { z } from 'zod';
import { hash, matches } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { channelFrom } from './discord.ts';
import { pingFor } from './ping.ts';
import { type Posting, postOnce, sameRaidDay, settle, setupOf } from './post-night.ts';

interface Schedule {
  raids: WeeklyRaid[];
  /** Discord role names to ping when signups post, split by commas. */
  ping?: string;
}
const EMPTY: Schedule = { raids: [] };

const MINUTE_MS = 60_000;
/** One raid that keeps failing must not hold up the others in the same check. */
const RETRY_AFTER_MS = 10 * MINUTE_MS;
const CHECK_STOPPED_AFTER_MS = 24 * 60 * MINUTE_MS;
const RECENT_DAYS = 7;
const AHEAD_DAYS = 14;
/** Signups open at most a week before the raid. */
const OPENS_WITHIN_DAYS = 7;
const MAX_RAIDS = 7;

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time such as 20:00');
const Weekday = z.number().int().min(0).max(6);
const RaidShape = z.object({
  version: z.string().nullable(),
  title: z.string().trim().min(1).max(60),
  typeId: z.string().refine((id) => RAID_TYPES.some((t) => t.id === id), 'Choose a raid'),
  raidCount: z.number().int().min(1).max(8),
  weekday: Weekday,
  time: Time,
  opensWeekday: Weekday,
  opensTime: Time,
  text: z.string().trim().max(1000),
  reserveLimit: z.number().int().min(1).max(10),
  discordLogin: z.boolean(),
  channelLink: z.string().trim().max(200).nullable(),
  on: z.boolean(),
});
const PingShape = z.object({
  version: z.string().nullable(),
  // Raid-Helper takes bare names, but people type them the way Discord shows them.
  ping: z
    .string()
    .max(100)
    .regex(/^[^<>]*$/, 'Type the role name as Discord shows it')
    .transform((names) =>
      names
        .split(',')
        .map((name) => name.trim().replace(/^@/, ''))
        .filter(Boolean)
        .join(','),
    ),
});
const ActionShape = z.object({ action: z.enum(['skip', 'unskip', 'post']) });

const postingId = (raid: WeeklyRaid, date: string) => `weekly-${raid.id}-${date}`;

const load = async (s: Services) => s.store.get<Schedule>('schedule', 'guild');

interface World {
  now: Date;
  raids: WeeklyRaid[];
  nights: Night[];
  postings: Map<string, Posting>;
}

async function look(s: Services, raids: WeeklyRaid[]): Promise<World> {
  const [nights, postings] = await Promise.all([
    s.store.list<Night>('night'),
    s.store.list<Posting>('posting'),
  ]);
  return {
    now: s.now(),
    raids,
    // Loot from a pug run must not stand in for the guild's own raid.
    nights: nights.map((x) => x.value).filter((n) => !n.lootOnly),
    postings: new Map(postings.map((x) => [x.id, x.value])),
  };
}

/** A night on this day for this kind of raid, whether the schedule or an officer made it. */
const nightOn = (w: World, raid: WeeklyRaid, date: string) =>
  w.nights.find(
    (n) => easternDate(n.startTime) === date && n.raids.some((r) => r.typeId === raid.typeId),
  );

/** An earlier raid this week whose signup must come first, because it brings the sheet. */
function waitsFor(w: World, raid: WeeklyRaid, day: RaidDate): string | null {
  for (const other of w.raids) {
    if (other.id === raid.id || other.typeId !== raid.typeId || !other.on) continue;
    for (const { date, startTime } of raidDates(other, new Date(day.startTime), -6, 0)) {
      if (
        startTime < day.startTime &&
        sharesSheet(startTime, day.startTime) &&
        new Date(startTime) > w.now &&
        !other.skipped.includes(date) &&
        w.postings.get(postingId(other, date))?.state !== 'posted' &&
        !nightOn(w, other, date)
      ) {
        return `Waiting for the ${WEEKDAYS[other.weekday]} signup, which brings the sheet for both`;
      }
    }
  }
  return null;
}

function stateOf(w: World, raid: WeeklyRaid, day: RaidDate): ScheduledDate {
  const posting = w.postings.get(postingId(raid, day.date));
  const night = nightOn(w, raid, day.date);
  const is = (state: ScheduledDate['state'], reason: string | null = null): ScheduledDate => ({
    ...day,
    weeklyId: raid.id,
    title: raid.title,
    state,
    reason,
    nightId: null,
  });
  if (night) return { ...is('posted'), nightId: night.id };
  // Nobody wants a signup back after deleting its night.
  if (posting?.state === 'posted') return is('posted', 'Its raid night was deleted');
  if (new Date(day.startTime) <= w.now) return is('missed', posting?.reason);
  if (raid.skipped.includes(day.date)) return is('skipped');
  if (posting) return is(posting.state, posting.reason);
  if (!raid.on) return is('paused');
  if (new Date(day.opensAt) > w.now) return is('planned');
  const reason = waitsFor(w, raid, day);
  return reason ? is('waiting', reason) : is('due');
}

export async function view(s: Services): Promise<ScheduleView> {
  const [saved, settings, lastCheck] = await Promise.all([
    load(s),
    settingsOf(s),
    s.store.get<{ at: string }>('schedule', 'check'),
  ]);
  const raids = saved?.value.raids ?? [];
  const w = await look(s, raids);
  const checkedAt = lastCheck?.value.at ?? null;
  return {
    version: saved?.version ?? null,
    raids,
    ping: saved?.value.ping ?? '',
    dates: raids
      .flatMap((raid) =>
        raidDates(raid, w.now, -RECENT_DAYS, AHEAD_DAYS)
          // A past date matters only if something was tried or made.
          .filter(
            (day) =>
              new Date(day.startTime) > w.now ||
              w.postings.has(postingId(raid, day.date)) ||
              nightOn(w, raid, day.date),
          )
          .map((day) => stateOf(w, raid, day)),
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    checkedAt,
    checkStopped:
      raids.some((r) => r.on) &&
      (!checkedAt || w.now.getTime() - new Date(checkedAt).getTime() > CHECK_STOPPED_AFTER_MS),
    ready: s.raidHelper !== null && settings.discord !== undefined,
  };
}

const FIELD_NAMES: [keyof WeeklyRaid, string][] = [
  ['title', 'title'],
  ['typeId', 'raid'],
  ['raidCount', 'number of raids'],
  ['weekday', 'day'],
  ['time', 'start time'],
  ['opensWeekday', 'day signups open'],
  ['opensTime', 'time signups open'],
  ['text', 'signup text'],
  ['reserveLimit', 'reserve limit'],
  ['discordLogin', 'softres.it sign-in'],
  ['channelLink', 'channel'],
];

const weeklyName = (raid: WeeklyRaid) => `weekly raid ${raid.title} on ${WEEKDAYS[raid.weekday]}`;

function raidChanges(old: WeeklyRaid | undefined, raid: WeeklyRaid): string | null {
  if (!old) return `added the ${weeklyName(raid)}, paused`;
  const fields = FIELD_NAMES.filter(([field]) => old[field] !== raid[field]).map(
    ([, name]) => name,
  );
  const parts = [
    fields.length > 0 && `changed the ${fields.join(', ')} of the ${weeklyName(old)}`,
    old.on !== raid.on && `${raid.on ? 'turned on' : 'paused'} the ${weeklyName(raid)}`,
  ].filter(Boolean);
  return parts.join('; ') || null;
}

export async function save(s: Job, id: string, body: unknown): Promise<ScheduleView> {
  const { version, ...input } = check(RaidShape, body);
  const { value: schedule } = (await load(s)) ?? { value: EMPTY };
  const old = schedule.raids.find((r) => r.id === id);
  if (!old && schedule.raids.length >= MAX_RAIDS) {
    throw new UserError(400, `The schedule holds up to ${MAX_RAIDS} weekly raids`);
  }
  if (
    schedule.raids.some(
      (r) => r.id !== id && r.weekday === input.weekday && r.typeId === input.typeId,
    )
  ) {
    throw new UserError(
      400,
      `That raid already has a weekly signup on ${WEEKDAYS[input.weekday]}. One signup can cover several raids`,
    );
  }
  if (input.channelLink) {
    const { serverId } = channelFrom(input.channelLink);
    const { discord } = await settingsOf(s);
    if (discord && discord.serverId !== serverId) {
      throw new UserError(400, 'That channel is in a different Discord server');
    }
  }
  if (input.on) await setupOf(s);
  const raid: WeeklyRaid = {
    ...input,
    channelLink: input.channelLink || null,
    id,
    // A new weekly raid starts paused, so nobody posts by accident.
    on: old ? input.on : false,
    skipped: old?.skipped ?? [],
  };
  const raids = old
    ? schedule.raids.map((r) => (r.id === id ? raid : r))
    : [...schedule.raids, raid];
  await s.store.put('schedule', 'guild', { ...schedule, raids }, version);
  const changes = raidChanges(old, raid);
  if (changes) s.did(changes);
  return view(s);
}

export async function savePing(s: Job, body: unknown): Promise<ScheduleView> {
  const { version, ping } = check(PingShape, body);
  const { value: schedule } = (await load(s)) ?? { value: EMPTY };
  await s.store.put('schedule', 'guild', { ...schedule, ping }, version);
  if (ping !== (schedule.ping ?? '')) {
    s.did(ping ? 'changed the role pinged for signups' : 'stopped pinging a role for signups');
  }
  return view(s);
}

export async function remove(s: Job, id: string): Promise<ScheduleView> {
  let old: WeeklyRaid | undefined;
  await update<Schedule>(s.store, 'schedule', 'guild', EMPTY, (schedule) => {
    old = schedule.raids.find((r) => r.id === id);
    return { ...schedule, raids: schedule.raids.filter((r) => r.id !== id) };
  });
  if (old) s.did(`removed the ${weeklyName(old)}`);
  return view(s);
}

export async function changeDate(s: Job, id: string, date: string, body: unknown) {
  const { action } = check(ActionShape, body);
  const raids = (await load(s))?.value.raids ?? [];
  const raid = raids.find((r) => r.id === id);
  const day = raid && raidDates(raid, s.now(), 0, AHEAD_DAYS).find((d) => d.date === date);
  if (!raid || !day) throw new UserError(404, 'That raid is not on the schedule');
  if (action === 'post') {
    await post(s, await look(s, raids), raid, day);
    return view(s);
  }
  const today = easternDate(s.now().toISOString());
  await update<Schedule>(s.store, 'schedule', 'guild', EMPTY, (schedule) => ({
    ...schedule,
    raids: schedule.raids.map((r) => {
      if (r.id !== id) return r;
      const others = r.skipped.filter((x) => x !== date && x >= today);
      return { ...r, skipped: action === 'skip' ? [...others, date] : others };
    }),
  }));
  const verb = action === 'skip' ? 'skipped' : 'stopped skipping';
  s.did(`${verb} ${raid.title}, ${shortDate(day.startTime)}`);
  return view(s);
}

async function post(s: Job, w: World, raid: WeeklyRaid, day: RaidDate) {
  const existing = nightOn(w, raid, day.date);
  if (existing) return;
  const id = postingId(raid, day.date);
  // Another try at the same raid, such as an officer's Create button, may have gone through.
  const wanted = {
    startTime: day.startTime,
    raids: [{ typeId: raid.typeId }],
  } as Night;
  for (const [other, posting] of w.postings) {
    if (other === id || posting.state === 'posted' || posting.state === 'failed') continue;
    if (sameRaidDay(posting.night, wanted) && (await settle(s, other, posting))) return;
  }
  const blocked = waitsFor(w, raid, day);
  if (blocked) throw new UserError(409, blocked);
  // One sheet covers Tuesday and Thursday, whichever was posted first.
  const sheetNight = w.nights
    .filter(
      (n) =>
        sharesSheet(n.startTime, day.startTime) &&
        n.raids.some((r) => r.typeId === raid.typeId && (r.sheetId ?? r.sheetAside)),
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const role = (await load(s))?.value.ping;
  const names = Array.from({ length: raid.raidCount }, (_, i) => `Raid ${i + 1}`);
  await postOnce(
    s,
    id,
    {
      title: `${raid.title}, ${shortDate(day.startTime)}`,
      startTime: day.startTime,
      text: raid.text,
      raids: names.map((name) => ({ typeId: raid.typeId, name })),
      sheet: sheetNight
        ? { kind: 'night', nightId: sheetNight.id }
        : { kind: 'new', reserveLimit: raid.reserveLimit, discordLogin: raid.discordLogin },
    },
    {
      ...(raid.channelLink && { channelId: channelFrom(raid.channelLink).channelId }),
      ...(role && { ping: pingFor(s, role) }),
    },
  );
}

export const isAutomaticCheck = (s: Services, key: string | null) =>
  Boolean(s.scheduleKey) && matches(hash(s.scheduleKey ?? ''), key);

/** Posts at most one due raid. The reply holds only counts, because the check's log is public. */
export async function run(s: Job, automatic: boolean) {
  if (automatic) {
    const at = s.now().toISOString();
    await update(s.store, 'schedule', 'check', { at }, () => ({ at }));
  }
  const raids = (await load(s))?.value.raids ?? [];
  const nothing = { posted: 0, failed: 0, more: false };
  if (!raids.some((r) => r.on)) return nothing;
  const w = await look(s, raids);
  const due = raids
    .filter((raid) => raid.on)
    .flatMap((raid) =>
      raidDates(raid, w.now, 0, OPENS_WITHIN_DAYS)
        .filter((day) => new Date(day.opensAt) <= w.now)
        .filter((day) => {
          const { state } = stateOf(w, raid, day);
          const tried = w.postings.get(postingId(raid, day.date))?.checkedAt;
          return (
            ['due', 'failed', 'unsure', 'posting'].includes(state) &&
            !waitsFor(w, raid, day) &&
            (!tried || w.now.getTime() - new Date(tried).getTime() >= RETRY_AFTER_MS)
          );
        })
        .map((day) => ({ raid, day })),
    )
    .sort((a, b) => a.day.startTime.localeCompare(b.day.startTime));
  const [next] = due;
  if (!next) return nothing;
  try {
    await post(s, w, next.raid, next.day);
    // Posting one raid can free another that waited for its sheet.
    return { posted: 1, failed: 0, more: true };
  } catch (error) {
    if (!(error instanceof UserError)) s.log(error);
    const id = postingId(next.raid, next.day.date);
    const saved = await s.store.get<Posting>('posting', id);
    if (saved && saved.value.state !== 'posted') {
      const checkedAt = w.now.toISOString();
      await update<Posting>(s.store, 'posting', id, saved.value, (p) => ({ ...p, checkedAt }));
    }
    return { posted: 0, failed: 1, more: saved !== null && due.length > 1 };
  }
}
