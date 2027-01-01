import {
  type Backups,
  type CharacterNames,
  matchPeople,
  type Night,
  placedIds,
  playerOf,
  type Raid,
  type Rosters,
  rosterChanges,
  splitNight,
  withDamageToo,
} from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { VersionConflict } from '../storage/store.ts';
import { writeTab } from './google-tab.ts';
import {
  type AnchorsRecord,
  currentSignups,
  getRaidNight,
  NO_ROSTERS,
  NO_SIGNUPS,
  type RostersRecord,
  type SignupsRecord,
  shownNames,
} from './records.ts';
import { missedMarker } from './ten-man.ts';
import { view } from './view.ts';
import { keptForOtherNights } from './week.ts';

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
  const [shown, settings, anchors, saved, nights, characters] = await Promise.all([
    view(s, id, false),
    settingsOf(s),
    s.store.get<AnchorsRecord>('anchors', 'guild'),
    s.store.get<Backups>('backups', 'guild'),
    s.store.list<Night>('night'),
    s.store.get<CharacterNames>('characters', 'guild'),
  ]);
  const backups = saved?.value ?? {};
  if (shown.night.status !== 'open') throw new UserError(409, 'Unlock the rosters first');
  const mark = await missedMarker(
    s,
    shown.night,
    nights.map((x) => x.value),
    characters?.value ?? {},
  );
  const data = { ...shown, signups: mark(shown.signups) };
  const peopleFor = (raid: Raid) => {
    const reserves = data.sheets.find((x) => x.id === raid.sheetId)?.reserves ?? [];
    return withDamageToo(matchPeople(data.signups, reserves, data.matches).people, backups);
  };
  const current = sent?.rosters ?? data.rosters;
  const { saves, days } = await keptForOtherNights(s, data, current, backups, mark);
  const rosters = splitNight(
    data.night.raids,
    peopleFor,
    current,
    { ...settings, anchors: Object.keys(anchors?.value ?? {}) },
    [...data.saves, ...saves],
  );
  if (saves.length > 0 && placedIds(rosters).size === 0) {
    throw new UserError(
      400,
      `Nobody was split. Everyone who can come tonight already fits on another night this week: ${[...new Set(days)].join(', ')}. To run this night too, drag people in from Not in a raid`,
    );
  }
  return rosters;
}

export async function saveRosters(s: Job, id: string, body: unknown) {
  const { version, rosters } = check(RostersShape, body);
  const { value: night } = await getRaidNight(s, id);
  if (night.status !== 'open') throw new UserError(409, 'Unlock the rosters first');
  const current = await s.store.get<RostersRecord>('rosters', id);
  if ((current?.version ?? null) !== version) throw new VersionConflict();
  const signups = currentSignups(
    (await s.store.get<SignupsRecord>('signups', id))?.value ?? NO_SIGNUPS,
  );
  const people = new Map(
    [...(current?.value.known ?? []), ...signups].map((x) => [x.id, x] as const),
  );
  const names = await shownNames(s, night, [...people.values()]);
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
        throw new UserError(400, `${names.get(person.id)} would be in two places at the same time`);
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
    (person) => names.get(person) ?? 'someone',
  );
  if (changes) s.did(changes, night);
  await writeTab(s, id);
}
