import {
  type Backups,
  continuesRaid,
  keptOutTonight,
  type Night,
  type NightView,
  type OtherNight,
  placedIds,
  type Rosters,
  type SaveEntry,
  type Signup,
  saveFor,
  saveState,
  shortDate,
  type WeekNight,
  weekOf,
  withDamageToo,
} from '@raid/shared';
import type { Services } from '../services.ts';
import {
  currentSignups,
  NO_ROSTERS,
  NO_SIGNUPS,
  type RostersRecord,
  type SignupsRecord,
} from './records.ts';
import { refresh } from './refresh.ts';
import { savesFor } from './view.ts';

/** The week's other unfinished nights with a run of their own of this kind of raid. */
const separateNights = (night: Night, nights: Night[], typeId: string) =>
  nights
    .filter(
      (other) =>
        other.id !== night.id &&
        !other.lootOnly &&
        other.status !== 'finished' &&
        weekOf(other.startTime) === weekOf(night.startTime) &&
        other.raids.some((r) => r.typeId === typeId) &&
        !continuesRaid(other, night, typeId),
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

const typesOf = (night: Night) => [...new Set(night.raids.map((r) => r.typeId))];

async function readNight(s: Services, night: Night, typeId: string) {
  const [signups, rosters] = await Promise.all([
    s.store.get<SignupsRecord>('signups', night.id),
    s.store.get<RostersRecord>('rosters', night.id),
  ]);
  const saved = rosters?.value.rosters ?? NO_ROSTERS;
  const raids = night.raids.filter((r) => r.typeId === typeId);
  const everyone = currentSignups(signups?.value ?? NO_SIGNUPS);
  const people = new Map([...(rosters?.value.known ?? []), ...everyone].map((x) => [x.id, x]));
  const spots = new Set(
    raids.flatMap((r) => (saved.slots[r.id] ?? []).flatMap((x) => x?.id ?? [])),
  );
  // Someone who cancelled after the rosters were saved no longer uses their run there.
  const coming = new Set(everyone.filter((x) => x.status !== 'absent').map((x) => x.id));
  return {
    raids,
    people: everyone.filter((x) => !saved.benched.includes(x.id)),
    placed: [...spots].flatMap((id) => (coming.has(id) ? (people.get(id) ?? []) : [])),
    settled: placedIds(saved).size > 0,
  };
}

/** Thursday's run is Tuesday's, so two nights that continue each other count as one. */
async function weekNights(s: Services, nights: Night[], typeId: string): Promise<WeekNight[]> {
  const runs: { night: Night; run: WeekNight }[] = [];
  for (const night of nights) {
    const { raids, people, placed, settled } = await readNight(s, night, typeId);
    const saves = await savesFor(s, night);
    const started = people.filter((x) => raids.some((r) => saveState(saves, x, r) === 'here'));
    const taken = [...placed, ...started];
    const same = runs.find((r) => continuesRaid(r.night, night, typeId));
    if (same) {
      same.run.people = add(same.run.people, people);
      same.run.taken = add(same.run.taken, taken);
      same.run.settled ||= settled;
      same.run.over &&= night.startTime <= s.now().toISOString();
      continue;
    }
    const over = night.startTime <= s.now().toISOString();
    runs.push({
      night,
      run: { id: night.id, startTime: night.startTime, raids, people, taken, settled, over },
    });
  }
  return runs.map((r) => r.run);
}

const add = (to: Signup[], more: Signup[]) => [
  ...to,
  ...more.filter((x) => !to.some((y) => y.id === x.id && y.className === x.className)),
];

/**
 * Who a split should leave out, as saves for another night, and which nights those could be.
 * Other nights are read again first, since who else can come there decides who is kept for them.
 */
export async function keptForOtherNights(
  s: Services,
  data: NightView,
  current: Rosters,
  backups: Backups,
  mark: (people: Signup[]) => Signup[],
): Promise<{ saves: SaveEntry[]; days: string[] }> {
  const { night } = data;
  const nights = (await s.store.list<Night>('night')).map((x) => x.value);
  const byType = typesOf(night).map((typeId) => ({
    typeId,
    others: separateNights(night, nights, typeId),
  }));
  const all = new Map(byType.flatMap((x) => x.others.map((n) => [n.id, n] as const)));
  const now = s.now().toISOString();
  await Promise.all(
    [...all.values()]
      .filter((n) => n.startTime > now)
      .map((n) => refresh(s, n.id).catch((error) => s.log(error))),
  );
  const marked = (people: Signup[]) => withDamageToo(mark(people), backups);
  const saves: SaveEntry[] = [];
  for (const { typeId, others } of byType) {
    const raids = night.raids.filter((r) => r.typeId === typeId);
    const [raid] = raids;
    if (!raid || others.length === 0) continue;
    const pinned = new Set(
      raids.flatMap((r) => (current.slots[r.id] ?? []).flatMap((x) => (x?.pinned ? x.id : []))),
    );
    const kept = keptOutTonight(
      {
        id: night.id,
        startTime: night.startTime,
        raids,
        people: marked(data.signups.filter((x) => !current.benched.includes(x.id))),
        pinned,
        saves: data.saves,
      },
      (await weekNights(s, others, typeId)).map((n) => ({
        ...n,
        people: marked(n.people),
        taken: marked(n.taken),
      })),
    );
    // No raid is called this, so the split reads it as a run that isn't tonight.
    saves.push(...kept.map((x) => saveFor(x, { ...raid, name: '' }, '')));
  }
  return { saves, days: [...all.values()].map((n) => shortDate(n.startTime)) };
}

/** Where else the people on this night signed up or have a spot this week. */
export async function otherNightsOf(
  s: Services,
  { night, signups, gone }: Pick<NightView, 'night' | 'signups' | 'gone'>,
  nights: Night[],
): Promise<Record<string, OtherNight[]>> {
  const found: Record<string, OtherNight[]> = {};
  if (night.status === 'finished') return found;
  for (const typeId of typesOf(night)) {
    for (const other of separateNights(night, nights, typeId)) {
      const { people, placed } = await readNight(s, other, typeId);
      const { id, startTime } = other;
      for (const x of [...signups, ...gone]) {
        const isPlaced = placed.some((y) => y.id === x.id && y.className === x.className);
        const canGo = people.some(
          (y) => y.id === x.id && (y.status === 'going' || y.status === 'late'),
        );
        if (!isPlaced && !(canGo && startTime > s.now().toISOString())) continue;
        found[x.id] = [...(found[x.id] ?? []), { id, startTime, typeId, placed: isPlaced }];
      }
    }
  }
  return found;
}
