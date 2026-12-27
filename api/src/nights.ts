import { randomBytes, randomUUID } from 'node:crypto';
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
  RAID_TYPES,
  type Raid,
  type Rosters,
  type SettingsView,
  type Sheet,
  type Signup,
  splitNight,
  type Targets,
} from '@raid/shared';
import { z } from 'zod';
import { hash, isOfficer, loadSettings, newKey, playerId, type Settings } from './auth/officer.ts';
import { UserError } from './errors.ts';
import type { Fetcher } from './imports/fetch.ts';
import { eventIdFrom, readEvent } from './imports/raid-helper.ts';
import { parseReserves, readSheet, sheetIdFrom } from './imports/softres.ts';
import { type Store, update, VersionConflict } from './storage/store.ts';

export interface Services {
  store: Store;
  get: Fetcher;
  now: () => Date;
  firstOfficerKey: string | undefined;
  log: (error: unknown) => void;
}

interface SignupsRecord {
  imported: Signup[];
  manual: Signup[];
  /** Specs an officer corrected, by person. */
  corrections: Record<string, { className: string; spec: string }>;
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
}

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

function check<T>(shape: z.ZodType<T>, body: unknown): T {
  const result = shape.safeParse(body);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new UserError(400, `Check ${issue?.path.join(' ') || 'the form'}: ${issue?.message}`);
}

const settingsOf = async (s: Services) => (await loadSettings(s.store)).value;

export const checkOfficer = async (s: Services, key: string | null) =>
  isOfficer(await settingsOf(s), s.firstOfficerKey, key);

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
    return spec ? { ...signup, ...spec } : signup;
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

export async function view(s: Services, id: string, key: string | null): Promise<NightView> {
  const night = await getNight(s, id);
  const [
    { value: settings, version: settingsVersion },
    signupsRecord,
    rostersRecord,
    sheets,
    matches,
  ] = await Promise.all([
    loadSettings(s.store),
    s.store.get<SignupsRecord>('signups', id),
    s.store.get<RostersRecord>('rosters', id),
    loadSheets(s, night.value),
    s.store.get<Matches>('matches', 'guild'),
  ]);
  const record = signupsRecord?.value ?? NO_SIGNUPS;
  const signups = currentSignups(record);
  const here = new Set(signups.map((x) => x.id));
  const officer = isOfficer(settings, s.firstOfficerKey, key);
  return {
    night: night.value,
    nightVersion: night.version,
    signups,
    signupsRefreshedAt: record.refreshedAt,
    signupsError: record.error,
    sheets,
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
    officer: officer ? { pairs: settings.pairs, settingsVersion } : null,
  };
}

export async function list(s: Services): Promise<NightSummary[]> {
  return (await s.store.list<Night>('night'))
    .map(({ value: { id, title, startTime, status } }) => ({ id, title, startTime, status }))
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
}

const Range = z
  .object({ min: z.number().int().min(0).max(40), max: z.number().int().min(0).max(40).nullable() })
  .refine((r) => r.max === null || r.max >= r.min, 'the most must not be below the least');
const TargetsShape = z.object({
  tanks: Range,
  healers: Range,
  buffs: z.array(z.enum(BUFFS.map((b) => b.id) as [string, ...string[]])),
});
const RaidInput = z.object({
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

function buildRaids(
  input: z.infer<typeof RaidInput>[],
  startTime: string,
  settings: Settings,
): Raid[] {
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

export async function create(s: Services, body: unknown): Promise<{ id: string }> {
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
  // Random enough that nobody can guess a page link.
  const id = randomBytes(9).toString('base64url');
  const night: Night = {
    id,
    title: title || 'Raid night',
    startTime,
    eventId,
    status: 'open',
    raids: buildRaids(input.raids, startTime, settings),
  };
  await s.store.put('night', id, night, null);
  await refresh(s, id, true);
  return { id };
}

const ChangeShape = z.object({
  version: z.string(),
  title: z.string().trim().min(1).max(80).optional(),
  status: z.enum(['open', 'locked']).optional(),
  raids: z.array(RaidInput).min(1).max(8).optional(),
});

export async function change(s: Services, id: string, body: unknown) {
  const input = check(ChangeShape, body);
  const { value: night, version } = await getNight(s, id);
  if (version !== input.version) throw new VersionConflict();
  const settings = await settingsOf(s);
  const next: Night = {
    ...night,
    title: input.title ?? night.title,
    status: input.status ?? night.status,
    raids: input.raids ? buildRaids(input.raids, night.startTime, settings) : night.raids,
  };
  await s.store.put('night', id, next, version);
  if (next.status === 'locked' && night.status === 'open') {
    const signups = currentSignups(
      (await s.store.get<SignupsRecord>('signups', id))?.value ?? NO_SIGNUPS,
    );
    const empty: RostersRecord = { rosters: NO_ROSTERS, known: [], lockedSignups: null };
    await update(s.store, 'rosters', id, empty, (r) => ({ ...r, lockedSignups: signups }));
  }
  if (input.raids) await refresh(s, id, true);
}

const SpecShape = z.object({ className: z.string(), spec: z.string() });
const findSpec = (input: z.infer<typeof SpecShape>) => {
  const spec = ALL_SPECS.find((x) => x.className === input.className && x.spec === input.spec);
  if (!spec) throw new UserError(400, 'Unknown class or spec');
  return spec;
};

export async function addSignup(s: Services, id: string, body: unknown) {
  const input = check(SpecShape.extend({ name: z.string().trim().min(1).max(40) }), body);
  const spec = findSpec(input);
  await getNight(s, id);
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => ({
    ...r,
    manual: [
      ...r.manual,
      {
        id: `m${randomUUID().replaceAll('-', '').slice(0, 15)}`,
        name: input.name,
        ...spec,
        status: 'going',
        order: 1000 + r.manual.length,
        manual: true,
      },
    ],
  }));
}

export async function correctSignup(s: Services, id: string, person: string, body: unknown) {
  const input = check(z.union([z.object({ remove: z.literal(true) }), SpecShape]), body);
  await getNight(s, id);
  if (!('remove' in input)) findSpec(input);
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) =>
    'remove' in input
      ? { ...r, manual: r.manual.filter((x) => x.id !== person) }
      : { ...r, corrections: { ...r.corrections, [person]: input } },
  );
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
  const [data, settings] = await Promise.all([view(s, id, null), settingsOf(s)]);
  if (data.night.status === 'locked') throw new UserError(409, 'Unlock the rosters first');
  const peopleFor = (raid: Raid) => {
    const reserves = data.sheets.find((x) => x.id === raid.sheetId)?.reserves ?? [];
    return matchPeople(data.signups, reserves, data.matches).people;
  };
  return splitNight(data.night.raids, peopleFor, sent?.rosters ?? data.rosters, settings);
}

export async function saveRosters(s: Services, id: string, body: unknown) {
  const { version, rosters } = check(RostersShape, body);
  const { value: night } = await getNight(s, id);
  if (night.status === 'locked') throw new UserError(409, 'Unlock the rosters first');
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
      if (!people.has(slot.id)) throw new UserError(400, 'Someone on the roster is not signed up');
      if (taken.has(slot.id)) throw new UserError(400, 'Someone is in two raids at the same time');
      taken.add(slot.id);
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
}

export async function pasteSheet(s: Services, id: string, body: unknown) {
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
  return { reserves: reserves.length };
}

export async function saveMatch(s: Services, body: unknown) {
  const input = check(z.object({ person: z.string(), character: z.string().nullable() }), body);
  await update<Matches>(s.store, 'matches', 'guild', {}, (saved) => {
    const next = { ...saved };
    if (input.character) next[input.person] = characterKey(input.character);
    else delete next[input.person];
    return next;
  });
}

function settingsView(value: Settings, version: string): SettingsView {
  const targets: Record<string, Targets> = {};
  for (const type of RAID_TYPES) targets[type.id] = value.targets[type.id] ?? type.targets;
  return { version, importantItems: value.importantItems, pairs: value.pairs, targets };
}

export async function getSettings(s: Services): Promise<SettingsView> {
  const { value, version } = await loadSettings(s.store);
  return settingsView(value, version);
}

const SettingsShape = z.object({
  version: z.string(),
  importantItems: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  pairs: z
    .array(z.object({ a: z.string(), b: z.string(), kind: z.enum(['together', 'apart']) }))
    .max(100)
    .optional(),
  targets: z.record(z.string(), TargetsShape).optional(),
});

export async function changeSettings(s: Services, body: unknown): Promise<SettingsView> {
  const { version, ...changes } = check(SettingsShape, body);
  const { value } = await loadSettings(s.store);
  const next: Settings = { ...value, ...changes };
  return settingsView(next, await s.store.put('settings', 'guild', next, version));
}

export async function replaceOfficerKey(s: Services): Promise<{ key: string }> {
  const { value, version } = await loadSettings(s.store);
  const key = newKey();
  await s.store.put('settings', 'guild', { ...value, officerHash: hash(key) }, version);
  return { key };
}
