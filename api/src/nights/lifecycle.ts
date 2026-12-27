import { type Night, type SaveEntry, saveFor, weekOf } from '@raid/shared';
import { z } from 'zod';
import { playerId } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { eventIdFrom, readEvent } from '../imports/raid-helper.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update, VersionConflict } from '../storage/store.ts';
import { writeTab } from './google-tab.ts';
import { writeLootTab } from './loot.ts';
import { buildRaids, newNightId, RaidInput } from './raids.ts';
import {
  currentSignups,
  getNight,
  loadSheets,
  NO_ROSTERS,
  NO_SIGNUPS,
  type RostersRecord,
  type SignupsRecord,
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

export async function remove(s: Job, id: string) {
  const { value: night } = await getNight(s, id);
  await writeSaves(s, night, []);
  await s.store.remove('rosters', id);
  await s.store.remove('signups', id);
  await s.store.remove('tab', id);
  await s.store.remove('notes', id);
  await s.store.remove('assignments', id);
  await s.store.remove('roster-post', id);
  const hadLoot = (await s.store.get('loot', id)) !== null;
  await s.store.remove('loot', id);
  await s.store.remove('night', id);
  s.did('deleted this night', night);
  if (hadLoot) await writeLootTab(s);
}
