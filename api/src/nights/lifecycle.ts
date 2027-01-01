import { type Night, playerOf, type SaveEntry, type Signup, saveFor, weekOf } from '@raid/shared';
import { z } from 'zod';
import { playerId } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { eventIdFrom, readEvent } from '../imports/raid-helper.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update, VersionConflict } from '../storage/store.ts';
import { everyoneSeen } from './attendance.ts';
import { removeLogs } from './consumes.ts';
import { writeTab } from './google-tab.ts';
import { writeLootTab } from './loot.ts';
import { buildRaids, newNightId, RaidInput } from './raids.ts';
import {
  currentSignups,
  getNight,
  getRaidNight,
  loadSheets,
  NO_ROSTERS,
  NO_SIGNUPS,
  type RostersRecord,
  type SignupsRecord,
  shownNames,
} from './records.ts';
import { refresh } from './refresh.ts';

const CreateShape = z.object({
  title: z.string().trim().max(80).optional(),
  eventLink: z.string().max(200).optional(),
  startTime: z.iso.datetime().optional(),
  raids: z.array(RaidInput).min(1).max(8),
});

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
  const { value: night, version } = await getRaidNight(s, id);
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
  if (input.raids && night.msOs) {
    // Such a night has no sheets, but keeps the ones it can go back to.
    const aside = new Map(night.raids.map((r) => [r.id, r.sheetAside]));
    next.raids = next.raids.map((r) => {
      const sheetAside = aside.get(r.id);
      return { ...r, sheetId: null, ...(sheetAside && { sheetAside }) };
    });
  }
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
  // The Loot tab names the night and its raids.
  if (await s.store.get('loot', id)) await writeLootTab(s);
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

/** What an officer changed about who raided on a night that was already finished. */
function corrections(night: Night, raided: Record<string, string[]>, name: (id: string) => string) {
  const parts = night.raids.flatMap((raid) => {
    const before = night.raided?.[raid.id] ?? [];
    const after = raided[raid.id] ?? [];
    const list = (ids: string[]) => ids.map(name).join(', ');
    const added = after.filter((id) => !before.includes(id));
    const removed = before.filter((id) => !after.includes(id));
    return [
      added.length > 0 && `added ${list(added)} to ${raid.name}`,
      removed.length > 0 && `removed ${list(removed)} from ${raid.name}`,
    ].filter(Boolean);
  });
  return parts.length > 0 ? `corrected who raided: ${parts.join('; ')}` : null;
}

/**
 * Records who raided, so the week's later nights keep them in the same raid. Sending it again for a
 * finished night corrects that and nothing else.
 */
export async function finish(s: Job, id: string, body: unknown) {
  const { version, raided: sent } = check(FinishShape, body);
  const { value: night, version: current } = await getRaidNight(s, id);
  if (version !== current) throw new VersionConflict();
  if (night.status === 'open') throw new UserError(409, 'Lock the rosters first');
  const raided = Object.fromEntries(night.raids.map((r) => [r.id, [...new Set(sent[r.id])]]));
  const saved = await s.store.get<RostersRecord>('rosters', id);
  const signups = (await s.store.get<SignupsRecord>('signups', id))?.value ?? NO_SIGNUPS;
  const people = new Map(
    [
      ...(saved?.value.filledIn ?? []),
      ...(saved?.value.known ?? []),
      ...currentSignups(signups),
    ].map((x) => [x.id, x]),
  );
  const strangers = Object.values(raided)
    .flat()
    .filter((x) => !people.has(x));
  if (strangers.length > 0) {
    const earlier = await everyoneSeen(s);
    for (const x of strangers) {
      const person = earlier.get(x);
      if (!person)
        throw new UserError(400, 'Someone who raided is not known here. Pick them again');
      people.set(x, { ...person, status: 'going' });
    }
  }
  const names = await shownNames(s, night, [...people.values()]);
  const nameOf = (x: string) => names.get(x) ?? 'someone';
  const missed: string[] = [];
  const filledIn = new Map<string, Signup>();
  const filledNames: string[] = [];
  const busy = new Set<string>();
  const entries = night.raids.flatMap((raid) => {
    const placed = new Set(saved?.value.rosters.slots[raid.id]?.flatMap((x) => (x ? [x.id] : [])));
    const came = raided[raid.id] ?? [];
    for (const x of placed) if (!came.includes(x)) missed.push(nameOf(x));
    return came.flatMap((x) => {
      const person = people.get(x);
      if (!person) return [];
      const place = `${raid.startTime}/${playerOf(person)}`;
      if (busy.has(place)) {
        throw new UserError(400, `${nameOf(x)} can only be in one raid at a time. Clear one`);
      }
      busy.add(place);
      if (!placed.has(x)) {
        filledIn.set(x, person);
        filledNames.push(`${nameOf(x)} (${raid.name})`);
      }
      return [saveFor(person, raid, id)];
    });
  });
  const correcting = night.status === 'finished';
  const record: RostersRecord = {
    ...(saved?.value ?? { rosters: NO_ROSTERS, known: [], lockedSignups: null }),
    filledIn: [...filledIn.values()],
  };
  // The sheet may have moved on to a later night since this one was finished.
  if (!correcting || !record.finalSheets) record.finalSheets = await loadSheets(s, night);
  await s.store.put('rosters', id, record, saved?.version ?? null);
  await s.store.put('night', id, { ...night, status: 'finished', raided }, version);
  if (correcting) {
    const changes = corrections(night, raided, nameOf);
    if (changes) s.did(changes, night);
  } else {
    const parts = [
      'finished the night',
      missed.length > 0 && `marked as not raiding: ${missed.join(', ')}`,
      filledNames.length > 0 && `filled in: ${filledNames.join(', ')}`,
    ];
    s.did(parts.filter(Boolean).join('; '), night);
  }
  await writeSaves(s, night, entries);
  await writeTab(s, id, true);
}

export async function remove(s: Job, id: string) {
  const { value: night } = await getNight(s, id);
  await writeSaves(s, night, []);
  await s.store.remove('rosters', id);
  await s.store.remove('signups', id);
  await s.store.remove('tab', id);
  await s.store.remove('notes', id);
  await s.store.remove('assignments', id);
  await s.store.remove('roster-post', id);
  await s.store.remove('new-sheet', id);
  await s.store.remove('vods', id);
  await s.store.remove('excuses', id);
  const hadLoot = (await s.store.get('loot', id)) !== null;
  await s.store.remove('loot', id);
  await removeLogs(s, id);
  await s.store.remove('night', id);
  s.did('deleted this night', night);
  if (hadLoot) await writeLootTab(s);
}
