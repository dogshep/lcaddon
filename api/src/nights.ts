import { randomBytes } from 'node:crypto';
import {
  ALL_SPECS,
  BUFFS,
  characterKey,
  type Flag,
  type Matches,
  matchPeople,
  type Night,
  type NightSummary,
  type NightView,
  nightRows,
  type Pair,
  playerOf,
  RAID_TYPES,
  type Raid,
  type Rosters,
  rosterChanges,
  type SaveEntry,
  type SettingsView,
  type Sheet,
  type Signup,
  saveFor,
  splitNight,
  type Targets,
  weekOf,
} from '@raid/shared';
import { z } from 'zod';
import { hash, loadSettings, manualId, playerId, type Settings } from './auth/officer.ts';
import { UserError } from './errors.ts';
import {
  type GoogleSheets,
  type NoteChanges,
  spreadsheetIdFrom,
  spreadsheetLink,
} from './google-sheet.ts';
import type { Fetcher } from './imports/fetch.ts';
import { eventIdFrom, readEvent } from './imports/raid-helper.ts';
import { parseReserves, readSheet, sheetIdFrom } from './imports/softres.ts';
import type { DiscordWebhook } from './setup/discord-webhook.ts';
import { channelLink, type RaidHelper } from './setup/raid-helper-api.ts';
import { postState } from './setup/roster-message.ts';
import { type Store, update, VersionConflict } from './storage/store.ts';

export interface Services {
  store: Store;
  get: Fetcher;
  /** Null until the Raid-Helper key is saved in Azure. */
  raidHelper: RaidHelper | null;
  /** Null until the webhook for posting rosters is saved in Azure. */
  discord: DiscordWebhook | null;
  google: GoogleSheets | null;
  /** Lets the automatic check run, and nothing else. */
  scheduleKey: string | undefined;
  now: () => Date;
  firstOfficerKey: string | undefined;
  log: (error: unknown) => void;
}

/** One officer's request, or one automatic check. */
export interface Job extends Services {
  /** Notes a finished change for the activity log. The text continues the officer's name. */
  did: (text: string, night?: { id: string; title: string }) => void;
}

interface SignupsRecord {
  imported: Signup[];
  manual: Signup[];
  /** What an officer corrected, by person. */
  corrections: Record<string, { className?: string; spec?: string; alt?: boolean }>;
  refreshedAt: string | null;
  triedAt: string | null;
  error: string | null;
}

interface RostersRecord {
  rosters: Rosters;
  /** People on a roster as they were when it was saved, in case they cancel. */
  known: Signup[];
  /** Everyone's signup when the rosters were locked. */
  lockedSignups: Signup[] | null;
  /** The reserves as they were when the night was finished. */
  finalSheets?: Sheet[];
}

/** How the night's tab in the Google Sheet is doing. */
interface TabRecord {
  /** Stands for what the tab holds, so an unchanged night is not written again. */
  written: string | null;
  writtenAt: string | null;
  error: string | null;
  /** Someone is writing until this time. */
  busyUntil: string | null;
  /** The night changed while it was being written. */
  again: boolean;
}

const NO_TAB: TabRecord = {
  written: null,
  writtenAt: null,
  error: null,
  busyUntil: null,
  again: false,
};

/** By person. `sheet` is what the Google Sheet showed last, which tells which side changed. */
type NotesRecord = Record<string, { text: string; sheet: string }>;

const TAB_BUSY_MS = 60_000;

const NO_SIGNUPS: SignupsRecord = {
  imported: [],
  manual: [],
  corrections: {},
  refreshedAt: null,
  triedAt: null,
  error: null,
};
const NO_ROSTERS: Rosters = { slots: {}, benched: [] };
const REFRESH_EVERY_MS = 60_000;

const emptySheet = (id: string): Sheet => ({
  id,
  reserves: [],
  refreshedAt: null,
  source: null,
  error: null,
});

export function check<T>(shape: z.ZodType<T>, body: unknown): T {
  const result = shape.safeParse(body);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new UserError(400, `Check ${issue?.path.join(' ') || 'the form'}: ${issue?.message}`);
}

export const settingsOf = async (s: Services) => (await loadSettings(s.store)).value;

async function getNight(s: Services, id: string) {
  const night = await s.store.get<Night>('night', id);
  if (!night) throw new UserError(404, 'There is no raid night at this link');
  return night;
}

const problem = (error: unknown) =>
  error instanceof UserError ? error.message : 'Reading the site failed';

/** Officer corrections win over what Raid-Helper says. */
function currentSignups(record: SignupsRecord): Signup[] {
  return [...record.imported, ...record.manual].map((signup) => {
    const fix = record.corrections[signup.id];
    const spec = fix && ALL_SPECS.find((x) => x.className === fix.className && x.spec === fix.spec);
    return { ...signup, ...spec, ...(fix?.alt === undefined ? {} : { alt: fix.alt }) };
  });
}

function flagsSince(before: Signup[] | null, now: Signup[]): Flag[] {
  if (!before) return [];
  const active = (x: Signup | undefined) => x && x.status !== 'absent' && x.status !== 'bench';
  const old = new Map(before.map((x) => [x.id, x]));
  const fresh = new Map(now.map((x) => [x.id, x]));
  const flags: Flag[] = [];
  for (const x of now) {
    const was = old.get(x.id);
    if (active(x) && !active(was)) flags.push({ id: x.id, name: x.name, kind: 'new' });
    else if (was && active(x) && (was.spec !== x.spec || was.className !== x.className)) {
      flags.push({ id: x.id, name: x.name, kind: 'changed' });
    }
  }
  for (const x of before) {
    if (active(x) && !active(fresh.get(x.id))) {
      flags.push({ id: x.id, name: x.name, kind: 'cancelled' });
    }
  }
  return flags;
}

const sheetIds = (night: Night) => [
  ...new Set(night.raids.flatMap((r) => (r.sheetId ? [r.sheetId] : []))),
];

async function loadSheets(s: Services, night: Night): Promise<Sheet[]> {
  return Promise.all(
    sheetIds(night).map(
      async (id) => (await s.store.get<Sheet>('sheet', id))?.value ?? emptySheet(id),
    ),
  );
}

export async function view(s: Services, id: string, officer: boolean): Promise<NightView> {
  const night = await getNight(s, id);
  const [
    { value: settings, version: settingsVersion },
    signupsRecord,
    rostersRecord,
    sheets,
    matches,
    saves,
    tab,
    notes,
  ] = await Promise.all([
    loadSettings(s.store),
    s.store.get<SignupsRecord>('signups', id),
    s.store.get<RostersRecord>('rosters', id),
    loadSheets(s, night.value),
    s.store.get<Matches>('matches', 'guild'),
    savesFor(s, night.value),
    s.store.get<TabRecord>('tab', id),
    s.store.get<NotesRecord>('notes', id),
  ]);
  const record = signupsRecord?.value ?? NO_SIGNUPS;
  const signups = currentSignups(record);
  const here = new Set(signups.map((x) => x.id));
  const data: NightView = {
    night: night.value,
    nightVersion: night.version,
    signups,
    signupsRefreshedAt: record.refreshedAt,
    signupsError: record.error,
    sheets: (night.value.status === 'finished' && rostersRecord?.value.finalSheets) || sheets,
    rosters: rostersRecord?.value.rosters ?? NO_ROSTERS,
    rostersVersion: rostersRecord?.version ?? null,
    gone: (rostersRecord?.value.known ?? []).filter((x) => !here.has(x.id)),
    flags:
      night.value.status === 'locked'
        ? flagsSince(rostersRecord?.value.lockedSignups ?? null, signups)
        : [],
    matches: Object.fromEntries(
      Object.entries(matches?.value ?? {}).filter(([person]) => here.has(person)),
    ),
    importantItems: settings.importantItems,
    saves: saves.filter((x) => here.has(x.id)),
    officer: null,
  };
  if (!officer) return data;
  return {
    ...data,
    officer: {
      pairs: settings.pairs,
      settingsVersion,
      notes: Object.fromEntries(
        Object.entries(notes?.value ?? {}).flatMap(([person, { text }]) =>
          text ? [[person, text]] : [],
        ),
      ),
      unfinished: await unfinishedBefore(s, night.value),
      google: settings.spreadsheetId
        ? {
            link: spreadsheetLink(settings.spreadsheetId),
            writtenAt: tab?.value.writtenAt ?? null,
            error: tab?.value.error ?? null,
          }
        : null,
      discordPost: await postState(s, data),
    },
  };
}

const summary = ({ id, title, startTime, status, raids }: Night): NightSummary => ({
  id,
  title,
  startTime,
  status,
  raids: raids.map(({ typeId, sheetId }) => ({ typeId, sheetId })),
});

/** Saves from the other nights of this raid week. */
async function savesFor(s: Services, night: Night): Promise<SaveEntry[]> {
  const week = await s.store.get<SaveEntry[]>('saves', weekOf(night.startTime));
  return (week?.value ?? []).filter((x) => x.nightId !== night.id);
}

async function unfinishedBefore(s: Services, night: Night): Promise<NightSummary[]> {
  if (night.status === 'finished') return [];
  const types = new Set(night.raids.map((r) => r.typeId));
  return (await s.store.list<Night>('night'))
    .map((x) => x.value)
    .filter(
      (other) =>
        other.id !== night.id &&
        other.status !== 'finished' &&
        other.startTime < night.startTime &&
        weekOf(other.startTime) === weekOf(night.startTime) &&
        other.raids.some((r) => types.has(r.typeId)),
    )
    .map(summary);
}

export async function list(s: Services): Promise<NightSummary[]> {
  return (await s.store.list<Night>('night'))
    .map((x) => summary(x.value))
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
}

async function refreshSignups(s: Services, night: Night, salt: string) {
  if (!night.eventId) return;
  const tried = s.now().toISOString();
  const toId = (discordId: string) => playerId(salt, discordId);
  try {
    const event = await readEvent(s.get, night.eventId, toId);
    await update<SignupsRecord>(s.store, 'signups', night.id, NO_SIGNUPS, (r) => ({
      ...r,
      imported: event.signups,
      refreshedAt: tried,
      triedAt: tried,
      error: null,
    }));
  } catch (error) {
    if (!(error instanceof UserError)) s.log(error);
    await update<SignupsRecord>(s.store, 'signups', night.id, NO_SIGNUPS, (r) => ({
      ...r,
      triedAt: tried,
      error: problem(error),
    }));
  }
}

async function refreshSheet(s: Services, id: string, salt: string) {
  const toId = (discordId: string) => playerId(salt, discordId);
  try {
    const reserves = await readSheet(s.get, id, toId);
    await update<Sheet>(s.store, 'sheet', id, emptySheet(id), () => ({
      id,
      reserves,
      refreshedAt: s.now().toISOString(),
      source: 'auto',
      error: null,
    }));
  } catch (error) {
    if (!(error instanceof UserError)) s.log(error);
    await update<Sheet>(s.store, 'sheet', id, emptySheet(id), (sheet) => ({
      ...sheet,
      error: problem(error),
    }));
  }
}

/** Reads both sites again, at most once a minute. A failure keeps the last good data. */
export async function refresh(s: Services, id: string, force = false) {
  const { value: night } = await getNight(s, id);
  // A finished night is a record of what happened.
  if (night.status === 'finished') return;
  const now = s.now().toISOString();
  let due = force;
  // Mark the attempt before reading, so several visitors at once cause one read.
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    due =
      force || !r.triedAt || s.now().getTime() - new Date(r.triedAt).getTime() >= REFRESH_EVERY_MS;
    return due ? { ...r, triedAt: now } : r;
  });
  if (!due) return;
  const { salt } = await settingsOf(s);
  await Promise.all([
    refreshSignups(s, night, salt),
    ...sheetIds(night).map((sheet) => refreshSheet(s, sheet, salt)),
  ]);
  await writeTab(s, id);
}

const UPCOMING_MS = 14 * 24 * 60 * 60_000;
const RAIDING_MS = 6 * 60 * 60_000;

/** Keeps the Google Sheet current for the coming nights while nobody has their pages open. */
export async function refreshUpcoming(s: Services) {
  if (!(await settingsOf(s)).spreadsheetId) return;
  const now = s.now().getTime();
  const nights = (await s.store.list<Night>('night')).filter(({ value }) => {
    const wait = new Date(value.startTime).getTime() - now;
    return value.status !== 'finished' && wait > -RAIDING_MS && wait < UPCOMING_MS;
  });
  await Promise.all(nights.map(({ id }) => refresh(s, id).catch(s.log)));
}

const Range = z
  .object({ min: z.number().int().min(0).max(40), max: z.number().int().min(0).max(40).nullable() })
  .refine((r) => r.max === null || r.max >= r.min, 'the most must not be below the least');
const TargetsShape = z.object({
  tanks: Range,
  healers: Range,
  buffs: z.array(z.enum(BUFFS.map((b) => b.id) as [string, ...string[]])),
});
export const RaidInput = z.object({
  id: z.string().max(40).optional(),
  typeId: z.enum(RAID_TYPES.map((t) => t.id) as [string, ...string[]]),
  name: z.string().trim().min(1).max(40),
  startTime: z.iso.datetime().optional(),
  sheetLink: z.string().max(200).optional(),
  targets: TargetsShape.optional(),
});
const CreateShape = z.object({
  title: z.string().trim().max(80).optional(),
  eventLink: z.string().max(200).optional(),
  startTime: z.iso.datetime().optional(),
  raids: z.array(RaidInput).min(1).max(8),
});

/** Random enough that nobody can guess a page link. */
export const newNightId = () => randomBytes(9).toString('base64url');

export function buildRaids(
  input: z.infer<typeof RaidInput>[],
  startTime: string,
  settings: Settings,
): Raid[] {
  // Names tie Thursday's raids to Tuesday's, so two raids cannot share one.
  if (new Set(input.map((r) => r.name.toLowerCase())).size < input.length) {
    throw new UserError(400, 'Give each raid its own name');
  }
  return input.map((r) => {
    const type = RAID_TYPES.find((t) => t.id === r.typeId);
    if (!type) throw new UserError(400, 'Unknown raid');
    return {
      id: r.id ?? randomBytes(6).toString('hex'),
      typeId: type.id,
      name: r.name,
      size: type.size,
      startTime: r.startTime ?? startTime,
      sheetId: r.sheetLink?.trim() ? sheetIdFrom(r.sheetLink) : null,
      targets: r.targets ?? settings.targets[type.id] ?? type.targets,
    };
  });
}

export async function create(s: Job, body: unknown): Promise<{ id: string }> {
  const input = check(CreateShape, body);
  const settings = await settingsOf(s);
  const eventId = input.eventLink?.trim() ? eventIdFrom(input.eventLink) : null;
  let title = input.title;
  let startTime = input.startTime;
  if (eventId && (!startTime || !title)) {
    const event = await readEvent(s.get, eventId, (x) => playerId(settings.salt, x));
    startTime ??= event.startTime;
    title ||= event.title;
  }
  if (!startTime) throw new UserError(400, 'Add a Raid-Helper link or a start time');
  const id = newNightId();
  const night: Night = {
    id,
    title: title || 'Raid night',
    startTime,
    eventId,
    status: 'open',
    raids: buildRaids(input.raids, startTime, settings),
  };
  await s.store.put('night', id, night, null);
  s.did('planned this night', night);
  await refresh(s, id, true);
  return { id };
}

const ChangeShape = z.object({
  version: z.string(),
  title: z.string().trim().min(1).max(80).optional(),
  status: z.enum(['open', 'locked']).optional(),
  raids: z.array(RaidInput).min(1).max(8).optional(),
});

const STATUS_CHANGE = {
  open: 'unlocked the rosters',
  locked: 'locked the rosters',
  finished: 'finished the night',
};

function nightChanges(before: Night, after: Night): string[] {
  const parts: string[] = [];
  if (before.title !== after.title) parts.push(`renamed the night from ${before.title}`);
  if (before.status !== after.status) {
    parts.push(before.status === 'finished' ? 'reopened the night' : STATUS_CHANGE[after.status]);
  }
  const old = new Map(before.raids.map((r) => [r.id, r]));
  for (const raid of after.raids) {
    const was = old.get(raid.id);
    old.delete(raid.id);
    if (!was) {
      parts.push(`added ${raid.name}`);
      continue;
    }
    if (was.name !== raid.name) parts.push(`renamed ${was.name} to ${raid.name}`);
    const changed = [
      was.typeId !== raid.typeId && 'raid',
      was.startTime !== raid.startTime && 'start time',
      was.sheetId !== raid.sheetId && 'softres.it sheet',
      JSON.stringify(was.targets) !== JSON.stringify(raid.targets) && 'needed roles and buffs',
    ].filter(Boolean);
    if (changed.length > 0) parts.push(`changed the ${changed.join(', ')} of ${raid.name}`);
  }
  for (const raid of old.values()) parts.push(`removed ${raid.name}`);
  return parts;
}

export async function change(s: Job, id: string, body: unknown) {
  const input = check(ChangeShape, body);
  const { value: night, version } = await getNight(s, id);
  if (version !== input.version) throw new VersionConflict();
  const settings = await settingsOf(s);
  if (night.status === 'finished' && input.raids) {
    throw new UserError(409, 'Reopen the night first');
  }
  const next: Night = {
    ...night,
    title: input.title ?? night.title,
    status: input.status ?? night.status,
    raids: input.raids ? buildRaids(input.raids, night.startTime, settings) : night.raids,
  };
  if (next.status !== 'finished') delete next.raided;
  if (next.raids.every((r) => r.sheetId)) delete next.sheetMissing;
  await s.store.put('night', id, next, version);
  const changes = nightChanges(night, next);
  if (changes.length > 0) s.did(changes.join('; '), next);
  if (night.status === 'finished' && next.status !== 'finished') await writeSaves(s, night, []);
  if (next.status === 'locked' && night.status === 'open') {
    const signups = currentSignups(
      (await s.store.get<SignupsRecord>('signups', id))?.value ?? NO_SIGNUPS,
    );
    const empty: RostersRecord = { rosters: NO_ROSTERS, known: [], lockedSignups: null };
    await update(s.store, 'rosters', id, empty, (r) => ({ ...r, lockedSignups: signups }));
  }
  if (input.raids) await refresh(s, id, true);
  await writeTab(s, id, next.status === 'locked');
}

/** Replaces what this night added to the week's saves. */
const writeSaves = (s: Services, night: Night, entries: SaveEntry[]) =>
  update<SaveEntry[]>(s.store, 'saves', weekOf(night.startTime), [], (week) => [
    ...week.filter((x) => x.nightId !== night.id),
    ...entries,
  ]);

const FinishShape = z.object({
  version: z.string(),
  raided: z.record(z.string(), z.array(z.string()).max(40)),
});

/** Records who raided, so the week's later nights keep them in the same raid. */
export async function finish(s: Job, id: string, body: unknown) {
  const { version, raided } = check(FinishShape, body);
  const { value: night, version: current } = await getNight(s, id);
  if (version !== current) throw new VersionConflict();
  if (night.status === 'open') throw new UserError(409, 'Lock the rosters first');
  const saved = await s.store.get<RostersRecord>('rosters', id);
  const signups = (await s.store.get<SignupsRecord>('signups', id))?.value ?? NO_SIGNUPS;
  const people = new Map(
    [...(saved?.value.known ?? []), ...currentSignups(signups)].map((x) => [x.id, x]),
  );
  const missed: string[] = [];
  const entries = night.raids.flatMap((raid) => {
    const placed = new Set(saved?.value.rosters.slots[raid.id]?.map((x) => x?.id));
    for (const personId of placed) {
      if (personId && !raided[raid.id]?.includes(personId)) {
        missed.push(people.get(personId)?.name ?? 'someone');
      }
    }
    return (raided[raid.id] ?? []).map((personId) => {
      const person = people.get(personId);
      if (!person || !placed.has(personId)) {
        throw new UserError(400, 'Someone who raided is not on that roster');
      }
      return saveFor(person, raid, id);
    });
  });
  if (saved) {
    const finalSheets = await loadSheets(s, night);
    await s.store.put('rosters', id, { ...saved.value, finalSheets }, saved.version);
  }
  await s.store.put('night', id, { ...night, status: 'finished', raided }, version);
  s.did(
    `finished the night${missed.length > 0 ? `; marked as not raiding: ${missed.join(', ')}` : ''}`,
    night,
  );
  await writeSaves(s, night, entries);
  await writeTab(s, id, true);
}

const TAB_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });

/** What the night's tab should hold now. */
async function tabOf(s: Services, spreadsheetId: string, id: string) {
  const data = await view(s, id, false);
  const title = `${TAB_DATE.format(new Date(data.night.startTime))} ${data.night.title}`;
  const rows = nightRows(data);
  return { title, rows, print: hash(JSON.stringify([spreadsheetId, title, rows])) };
}

/** The newer of the two notes, or both when each side changed, so nothing typed is lost. */
function mergeNote(site: string, last: string, seen: string[]): string {
  const typed = [...new Set(seen)].filter((x) => x !== last);
  if (typed.length === 0) return site;
  const sheet = typed.filter(Boolean).join(' | ');
  if (site === last || sheet.includes(site)) return sheet;
  return sheet ? `${sheet} | ${site}` : site;
}

/** Brings the tab and the notes up to date. Returns what the tab now holds. */
async function syncTab(s: Services, spreadsheetId: string, id: string, written: string | null) {
  if (!s.google) throw new UserError(400, 'The Google key is missing in Azure');
  const seen = new Map<string, string[]>();
  for (const { id: person, note } of await s.google.readNotes(spreadsheetId, id)) {
    seen.set(person, [...(seen.get(person) ?? []), note]);
  }
  const before = (await s.store.get<NotesRecord>('notes', id))?.value ?? {};
  const changes: NoteChanges = {};
  for (const person of new Set([...seen.keys(), ...Object.keys(before)])) {
    const { text, sheet } = before[person] ?? { text: '', sheet: '' };
    const inSheet = seen.get(person) ?? [];
    changes[person] = { seen: inSheet, text: mergeNote(text, sheet, inSheet) };
  }
  const tab = await tabOf(s, spreadsheetId, id);
  const stale = Object.values(changes).some((n) => n.seen.some((x) => x !== n.text));
  if (written !== tab.print || stale) {
    await s.google.writeTab(spreadsheetId, id, tab.title, tab.rows, changes);
  }
  const isNew = Object.entries(changes).some(([person, { text }]) => {
    const old = before[person] ?? { text: '', sheet: '' };
    return old.text !== text || old.sheet !== text;
  });
  if (isNew) {
    await update<NotesRecord>(s.store, 'notes', id, {}, (now) => {
      const next = { ...now };
      for (const [person, { text }] of Object.entries(changes)) {
        const old = now[person]?.text ?? '';
        // Keep what an officer saved on the page in the meantime. The next round writes it.
        const kept = old === (before[person]?.text ?? '') ? text : old;
        next[person] = { text: kept, sheet: text };
      }
      return next;
    });
  }
  return tab.print;
}

/**
 * Syncs the night's tab with the planner. It writes only if something changed, or always with
 * `force`. A problem is saved for the page to show, and stops nothing else.
 */
export async function writeTab(s: Services, id: string, force = false) {
  const { spreadsheetId } = await settingsOf(s);
  if (!spreadsheetId) return;
  const until = () => new Date(s.now().getTime() + TAB_BUSY_MS).toISOString();
  try {
    // One writer at a time, so an older write can never land on top of a newer one.
    let mine = false;
    let written: string | null = null;
    await update<TabRecord>(s.store, 'tab', id, NO_TAB, (r) => {
      mine = r.busyUntil === null || new Date(r.busyUntil) <= s.now();
      written = force ? null : r.written;
      return mine ? { ...r, busyUntil: until(), again: false } : { ...r, again: true };
    });
    while (mine) {
      let error: string | null = null;
      try {
        written = await syncTab(s, spreadsheetId, id, written);
      } catch (reason) {
        if (!(reason instanceof UserError)) s.log(reason);
        error = reason instanceof UserError ? reason.message : 'Writing to Google failed';
        written = null;
      }
      await update<TabRecord>(s.store, 'tab', id, NO_TAB, (r) => {
        mine = r.again && !error;
        return {
          written,
          writtenAt: error ? r.writtenAt : s.now().toISOString(),
          error,
          busyUntil: mine ? until() : null,
          again: false,
        };
      });
    }
  } catch (error) {
    s.log(error);
  }
}

export async function saveNote(s: Job, id: string, person: string, body: unknown) {
  const { text } = check(z.object({ text: z.string().trim().max(500) }), body);
  const data = await view(s, id, false);
  const { name } = [...data.signups, ...data.gone].find((x) => x.id === person) ?? {};
  if (!name) {
    throw new UserError(404, 'That person is not on this night');
  }
  await update<NotesRecord>(s.store, 'notes', id, {}, (notes) => ({
    ...notes,
    [person]: { text, sheet: notes[person]?.sheet ?? '' },
  }));
  s.did(`${text ? 'changed' : 'removed'} the note on ${name}`, data.night);
  await writeTab(s, id);
}

export async function retryGoogle(s: Job, id: string) {
  const { value: night } = await getNight(s, id);
  await writeTab(s, id, true);
  const tab = await s.store.get<TabRecord>('tab', id);
  if (tab && !tab.value.error) s.did('updated the Google Sheet', night);
}

export async function remove(s: Job, id: string) {
  const { value: night } = await getNight(s, id);
  await writeSaves(s, night, []);
  await s.store.remove('rosters', id);
  await s.store.remove('signups', id);
  await s.store.remove('tab', id);
  await s.store.remove('notes', id);
  await s.store.remove('roster-post', id);
  await s.store.remove('night', id);
  s.did('deleted this night', night);
}

const SpecShape = z.object({ className: z.string(), spec: z.string() });
const findSpec = (input: z.infer<typeof SpecShape>) => {
  const spec = ALL_SPECS.find((x) => x.className === input.className && x.spec === input.spec);
  if (!spec) throw new UserError(400, 'Unknown class or spec');
  return spec;
};

export async function addSignup(s: Job, id: string, body: unknown) {
  const input = check(
    SpecShape.extend({
      name: z.string().trim().min(1).max(40),
      altOf: z.string().optional(),
    }),
    body,
  );
  const spec = findSpec(input);
  const { value: night } = await getNight(s, id);
  const personId = manualId((await settingsOf(s)).salt, input.name);
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    const everyone = [...r.imported, ...r.manual];
    if (everyone.some((x) => x.id === personId)) {
      throw new UserError(400, `${input.name} is already on the list`);
    }
    if (input.altOf && !everyone.some((x) => x.id === input.altOf && !x.altOf)) {
      throw new UserError(400, 'Pick the main character this alt belongs to');
    }
    const signup: Signup = {
      id: personId,
      name: input.name,
      ...spec,
      status: 'going',
      order: 1000 + r.manual.length,
      manual: true,
      ...(input.altOf ? { alt: true, altOf: input.altOf } : {}),
    };
    return { ...r, manual: [...r.manual, signup] };
  });
  s.did(
    `added ${input.name} by hand as ${input.altOf ? 'an alt, ' : ''}${spec.spec} ${spec.className}`,
    night,
  );
  await writeTab(s, id);
}

const CorrectionShape = z.union([
  z.object({ remove: z.literal(true) }),
  z.object({ alt: z.boolean() }),
  SpecShape,
]);

export async function correctSignup(s: Job, id: string, person: string, body: unknown) {
  const input = check(CorrectionShape, body);
  const { value: night } = await getNight(s, id);
  if ('spec' in input) findSpec(input);
  let name = 'someone';
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    name = [...r.imported, ...r.manual].find((x) => x.id === person)?.name ?? name;
    if ('remove' in input) return { ...r, manual: r.manual.filter((x) => x.id !== person) };
    const correction = { ...r.corrections[person], ...input };
    return { ...r, corrections: { ...r.corrections, [person]: correction } };
  });
  if ('remove' in input) s.did(`removed the signup of ${name}`, night);
  else if ('alt' in input) s.did(`marked ${name} as ${input.alt ? 'an alt' : 'a main'}`, night);
  else s.did(`changed ${name} to ${input.spec} ${input.className}`, night);
  await writeTab(s, id);
}

const RosterInput = z.object({
  slots: z.record(
    z.string(),
    z.array(z.object({ id: z.string(), pinned: z.boolean() }).nullable()).max(40),
  ),
  benched: z.array(z.string()).max(200),
});
const RostersShape = z.object({ version: z.string().nullable(), rosters: RosterInput });

/** Suggests rosters without saving. Pins come from the officer's page, saved or not. */
export async function split(s: Services, id: string, body: unknown): Promise<Rosters> {
  const sent = check(z.object({ rosters: RosterInput }).optional(), body);
  const [data, settings] = await Promise.all([view(s, id, false), settingsOf(s)]);
  if (data.night.status !== 'open') throw new UserError(409, 'Unlock the rosters first');
  const peopleFor = (raid: Raid) => {
    const reserves = data.sheets.find((x) => x.id === raid.sheetId)?.reserves ?? [];
    return matchPeople(data.signups, reserves, data.matches).people;
  };
  return splitNight(
    data.night.raids,
    peopleFor,
    sent?.rosters ?? data.rosters,
    settings,
    data.saves,
  );
}

export async function saveRosters(s: Job, id: string, body: unknown) {
  const { version, rosters } = check(RostersShape, body);
  const { value: night } = await getNight(s, id);
  if (night.status !== 'open') throw new UserError(409, 'Unlock the rosters first');
  const current = await s.store.get<RostersRecord>('rosters', id);
  if ((current?.version ?? null) !== version) throw new VersionConflict();
  const signups = currentSignups(
    (await s.store.get<SignupsRecord>('signups', id))?.value ?? NO_SIGNUPS,
  );
  const people = new Map(
    [...(current?.value.known ?? []), ...signups].map((x) => [x.id, x] as const),
  );
  const busy = new Map<string, Set<string>>();
  for (const [raidId, slots] of Object.entries(rosters.slots)) {
    const raid = night.raids.find((r) => r.id === raidId);
    if (!raid || slots.length > raid.size) throw new UserError(400, 'That roster does not fit');
    const taken = busy.get(raid.startTime) ?? new Set();
    busy.set(raid.startTime, taken);
    for (const slot of slots) {
      if (!slot) continue;
      const person = people.get(slot.id);
      if (!person) throw new UserError(400, 'Someone on the roster is not signed up');
      if (taken.has(playerOf(person))) {
        throw new UserError(400, `${person.name} would be in two places at the same time`);
      }
      taken.add(playerOf(person));
    }
  }
  const placed = new Set(
    Object.values(rosters.slots).flatMap((x) => x.flatMap((y) => (y ? [y.id] : []))),
  );
  const next: RostersRecord = {
    rosters,
    known: [...people.values()].filter((x) => placed.has(x.id)),
    lockedSignups: null,
  };
  await s.store.put('rosters', id, next, version);
  const changes = rosterChanges(
    current?.value.rosters ?? NO_ROSTERS,
    rosters,
    night.raids,
    (person) => people.get(person)?.name ?? 'someone',
  );
  if (changes) s.did(changes, night);
  await writeTab(s, id);
}

export async function pasteSheet(s: Job, id: string, body: unknown) {
  const { csv } = check(z.object({ csv: z.string().max(500_000) }), body);
  const { salt } = await settingsOf(s);
  const reserves = parseReserves(csv, (x) => playerId(salt, x));
  await update<Sheet>(s.store, 'sheet', id, emptySheet(id), () => ({
    id,
    reserves,
    refreshedAt: s.now().toISOString(),
    source: 'pasted',
    error: null,
  }));
  s.did(`pasted a softres.it export with ${reserves.length} reserves`);
  return { reserves: reserves.length };
}

/** Matches and pairs belong to the whole guild, so any night may know the person. */
async function namesOf(s: Services): Promise<(id: string) => string> {
  const names = new Map<string, string>();
  for (const { value } of await s.store.list<SignupsRecord>('signups')) {
    for (const x of [...value.imported, ...value.manual]) names.set(x.id, x.name);
  }
  return (id) => names.get(id) ?? 'someone';
}

export async function saveMatch(s: Job, body: unknown) {
  const input = check(z.object({ person: z.string(), character: z.string().nullable() }), body);
  const name = (await namesOf(s))(input.person);
  await update<Matches>(s.store, 'matches', 'guild', {}, (saved) => {
    const next = { ...saved };
    if (input.character) next[input.person] = characterKey(input.character);
    else delete next[input.person];
    return next;
  });
  s.did(
    input.character
      ? `matched ${name} to the character ${input.character}`
      : `undid the name match of ${name}`,
  );
}

function settingsView(s: Services, value: Settings, version: string): SettingsView {
  const targets: Record<string, Targets> = {};
  for (const type of RAID_TYPES) targets[type.id] = value.targets[type.id] ?? type.targets;
  return {
    version,
    importantItems: value.importantItems,
    pairs: value.pairs,
    targets,
    hasRaidHelperKey: s.raidHelper !== null,
    hasDiscordWebhook: s.discord !== null,
    discord: value.discord ? { channelLink: channelLink(value.discord) } : null,
    google: {
      email: s.google?.email ?? null,
      link: value.spreadsheetId ? spreadsheetLink(value.spreadsheetId) : null,
    },
  };
}

export async function getSettings(s: Services): Promise<SettingsView> {
  const { value, version } = await loadSettings(s.store);
  return settingsView(s, value, version);
}

const SettingsShape = z.object({
  version: z.string(),
  importantItems: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  pairs: z
    .array(z.object({ a: z.string(), b: z.string(), kind: z.enum(['together', 'apart']) }))
    .max(100)
    .optional(),
  targets: z.record(z.string(), TargetsShape).optional(),
  googleLink: z.string().max(300).optional(),
});

async function settingsChanges(s: Services, before: Settings, after: Settings) {
  const parts: string[] = [];
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  for (const type of RAID_TYPES) {
    const of = (x: Settings) => x.targets[type.id] ?? type.targets;
    if (differs(of(before), of(after))) {
      parts.push(`changed the needed roles and buffs for ${type.name}`);
    }
  }
  if (differs(before.importantItems, after.importantItems)) {
    parts.push('changed the loot to spread first');
  }
  if ((before.spreadsheetId ?? null) !== (after.spreadsheetId ?? null)) {
    parts.push(after.spreadsheetId ? 'connected a Google Sheet' : 'disconnected the Google Sheet');
  }
  if (differs(before.pairs, after.pairs)) {
    const nameOf = await namesOf(s);
    const missingFrom = (list: Pair[]) => (p: Pair) => !list.some((x) => !differs(x, p));
    const say = ({ a, b, kind }: Pair) => `keep ${nameOf(a)} and ${nameOf(b)} ${kind}`;
    for (const p of after.pairs.filter(missingFrom(before.pairs))) {
      parts.push(`asked to ${say(p)}`);
    }
    for (const p of before.pairs.filter(missingFrom(after.pairs))) {
      parts.push(`no longer asks to ${say(p)}`);
    }
  }
  return parts;
}

export async function changeSettings(s: Job, body: unknown): Promise<SettingsView> {
  const { version, googleLink, ...changes } = check(SettingsShape, body);
  const { value } = await loadSettings(s.store);
  const next: Settings = { ...value, ...changes };
  if (googleLink !== undefined) {
    next.spreadsheetId = googleLink.trim() ? spreadsheetIdFrom(googleLink) : null;
    if (next.spreadsheetId && !s.google) {
      throw new UserError(400, 'Save the Google key in Azure first');
    }
    // Opening it now shows a sharing problem here, not on raid night.
    if (next.spreadsheetId) await s.google?.name(next.spreadsheetId);
  }
  const parts = await settingsChanges(s, value, next);
  const saved = await s.store.put('settings', 'guild', next, version);
  if (parts.length > 0) s.did(parts.join('; '));
  return settingsView(s, next, saved);
}
