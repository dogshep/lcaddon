import {
  type AttendanceView,
  attendance,
  type CharacterNames,
  type DiscordPicks,
  type Excuses,
  type KnownPerson,
  type Matches,
  type Night,
  type NightRecord,
  RAID_TYPES,
  type Signup,
  withMatchedNames,
} from '@raid/shared';
import type { Services } from '../services.ts';
import {
  currentSignups,
  NO_ROSTERS,
  NO_SIGNUPS,
  type RostersRecord,
  type SignupsRecord,
} from './records.ts';

/** Everyone the planner has seen on any night, as they last signed up. */
export async function everyoneSeen(s: Services): Promise<Map<string, Signup>> {
  const [nights, signups] = await Promise.all([
    s.store.list<Night>('night'),
    s.store.list<SignupsRecord>('signups'),
  ]);
  const startOf = new Map(nights.map((n) => [n.id, n.value.startTime]));
  const oldestFirst = signups.sort((a, b) =>
    (startOf.get(a.id) ?? '').localeCompare(startOf.get(b.id) ?? ''),
  );
  return new Map(oldestFirst.flatMap((x) => currentSignups(x.value).map((p) => [p.id, p])));
}

/** Nights that say who raided. */
export const countedNights = (nights: Night[]) =>
  nights.filter((n) => n.status === 'finished' && !n.lootOnly);

/** For picking someone who is not on a night's signup. */
export async function knownPeople(s: Services): Promise<KnownPerson[]> {
  const [everyone, characters] = await Promise.all([
    everyoneSeen(s),
    s.store.get<CharacterNames>('characters', 'guild'),
  ]);
  return [...everyone.values()]
    .map(({ id, name, className, spec }) => {
      const character = characters?.value[id];
      return { id, name, className, spec, ...(character ? { character } : {}) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** What is saved about these nights, for counting who raided. */
export async function nightRecords(s: Services, nights: Night[]): Promise<NightRecord[]> {
  if (nights.length === 0) return [];
  const [signups, rosters, matches, excuses] = await Promise.all([
    s.store.list<SignupsRecord>('signups'),
    s.store.list<RostersRecord>('rosters'),
    s.store.get<Matches>('matches', 'guild'),
    s.store.list<Excuses>('excuses'),
  ]);
  const excusesOf = new Map(excuses.map((x) => [x.id, x.value]));
  const signupsOf = new Map(signups.map((x) => [x.id, x.value]));
  const rostersOf = new Map(rosters.map((x) => [x.id, x.value]));
  return nights.map((night) => {
    const saved = rostersOf.get(night.id);
    const sheets = saved?.finalSheets ?? [];
    const named = (people: Signup[] = []) => withMatchedNames(people, sheets, matches?.value ?? {});
    return {
      night,
      signups: named(currentSignups(signupsOf.get(night.id) ?? NO_SIGNUPS)),
      rosters: saved?.rosters ?? NO_ROSTERS,
      known: named(saved?.known),
      filledIn: named(saved?.filledIn),
      lockedSignups: named(saved?.lockedSignups ?? []),
      sheets,
      excuses: excusesOf.get(night.id) ?? {},
    };
  });
}

/** Only for officers. `raid` is the kind of raid to count, or missing for all of them. */
export async function attendanceView(
  s: Services,
  query: Record<string, string>,
): Promise<AttendanceView> {
  const [nights, characters, picks] = await Promise.all([
    s.store.list<Night>('night'),
    s.store.get<CharacterNames>('characters', 'guild'),
    s.store.get<DiscordPicks>('discord-links', 'guild'),
  ]);
  const finished = countedNights(nights.map((n) => n.value));
  const records = await nightRecords(s, finished);
  const types = new Set(finished.flatMap((n) => n.raids.map((r) => r.typeId)));
  const now = s.now().toISOString();
  return {
    ...attendance(records, characters?.value ?? {}, query.raid || null, picks?.value),
    unfinished: nights
      .map((n) => n.value)
      .filter((n) => n.status !== 'finished' && n.startTime < now)
      .sort((a, b) => b.startTime.localeCompare(a.startTime))
      .map(({ id, title, startTime }) => ({ id, title, startTime })),
    raidTypes: RAID_TYPES.map((t) => t.id).filter((id) => types.has(id)),
  };
}
