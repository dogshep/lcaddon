import { type AnotherRaid, anotherRaids, type Spare } from './another-ten.ts';
import { joinByName, type NightRecord } from './attendance.ts';
import type { Backups } from './backups.ts';
import type { CharacterNames } from './characters.ts';
import type { ClassName, Night, Role, Signup } from './types.ts';
import { playerOf } from './types.ts';

const SIZE = 10;

export interface TenManPerson {
  id: string;
  name: string;
  className: ClassName | null;
  role: Role | null;
  /** When the nights they signed up for start, earliest first. */
  starts: string[];
}

export interface TenManView {
  /** This week's 10-player nights, and how many of them have rosters. */
  nights: number;
  withRosters: number;
  /** Signed up as going or late, with no spot on any of the nights. */
  waiting: TenManPerson[];
  /** The same, but only ever tentative or on the bench, so they are not counted. */
  maybe: TenManPerson[];
  /** Nights still to come that have no saved rosters, so nobody can say yet who is left over. */
  unsaved: number;
  /** Whether another raid could be filled, for each evening still to come. */
  another: AnotherRaid[];
}

export const isTenManNight = (night: Night) =>
  !night.lootOnly && night.raids.some((r) => r.size === SIZE);

const ORDER: Record<Role, number> = { tank: 0, healer: 1, melee: 2, ranged: 2 };

const comes = (p: Signup) => p.status === 'going' || p.status === 'late';

/**
 * The players who wanted a 10-player raid last week and got none. A night with no rosters in the
 * planner says nothing about who raided, so it doesn't count.
 */
export function missedTenMan(
  lastWeek: NightRecord[],
  characters: CharacterNames,
  now = new Date(),
): Set<string> {
  const known = lastWeek.filter(
    (r) => r.night.raided || Object.values(r.rosters.slots).some((slots) => slots.some(Boolean)),
  );
  return new Set(tenManWaiting(known, characters, {}, now).waiting.map((p) => p.id));
}

/** Who signed up for a 10-player raid and has no spot in any. `week` is one raid week's nights. */
export function tenManWaiting(
  week: NightRecord[],
  characters: CharacterNames,
  backups: Backups = {},
  now = new Date(),
): TenManView {
  const records = week
    .filter((r) => isTenManNight(r.night))
    .sort((a, b) => a.night.startTime.localeCompare(b.night.startTime));
  const joined = joinByName(records, characters);
  const rowOf = (p: Signup) => joined.get(playerOf(p)) ?? playerOf(p);
  const placed = new Set<string>();
  const signups = new Map<string, { signup: Signup; start: string }[]>();
  let withRosters = 0;
  let unsaved = 0;
  const ahead = records.filter(
    (r) => r.night.status !== 'finished' && new Date(r.night.startTime) > now,
  );
  for (const r of records) {
    const raids = r.night.raids.filter((raid) => raid.size === SIZE);
    const { raided } = r.night;
    const spots = new Set(
      raids.flatMap((raid) =>
        raided
          ? (raided[raid.id] ?? [])
          : (r.rosters.slots[raid.id] ?? []).flatMap((slot) => slot?.id ?? []),
      ),
    );
    if (spots.size > 0) withRosters += 1;
    else if (ahead.includes(r)) unsaved += 1;
    // Someone who cancelled after the rosters were saved no longer has their spot.
    const coming = new Set(r.signups.filter((p) => p.status !== 'absent').map((p) => p.id));
    for (const p of [...r.signups, ...r.known, ...r.filledIn]) {
      if (spots.has(p.id) && (raided || coming.has(p.id))) placed.add(rowOf(p));
    }
    for (const signup of r.signups) {
      if (signup.status === 'absent') continue;
      const row = rowOf(signup);
      signups.set(row, [...(signups.get(row) ?? []), { signup, start: r.night.startTime }]);
    }
  }
  const evenings = ahead.flatMap((r) => {
    const raid = r.night.raids.find((x) => x.size === SIZE);
    if (!raid) return [];
    const people = new Map<string, Signup[]>();
    for (const p of r.signups) {
      const row = rowOf(p);
      // Someone officers set aside for the evening is not free to raid.
      if (placed.has(row) || r.rosters.benched.includes(p.id)) continue;
      if (comes(p) || p.status === 'tentative') people.set(row, [...(people.get(row) ?? []), p]);
    }
    const spare = [...people.values()].map((all): Spare => {
      const going = all.filter(comes);
      // Their main goes first, as it says who they are.
      const own = (going.length > 0 ? going : all).sort(
        (a, b) => Number(Boolean(a.altOf)) - Number(Boolean(b.altOf)),
      );
      return { name: (own[0] as Signup).name, signups: own, tentative: going.length === 0 };
    });
    return [{ start: r.night.startTime, raid, people: spare }];
  });
  const view: TenManView = {
    nights: records.length,
    withRosters,
    waiting: [],
    maybe: [],
    unsaved,
    another: unsaved > 0 ? [] : anotherRaids(evenings, backups),
  };
  for (const [id, all] of signups) {
    if (placed.has(id)) continue;
    const going = all.filter((x) => comes(x.signup));
    const counted = going.length > 0 ? going : all;
    // Their main says who they are, whatever alts they also signed up.
    const { signup } = counted.find((x) => !x.signup.altOf) ?? counted[0] ?? {};
    if (!signup) continue;
    const { name, className, role } = signup;
    const starts = [...new Set(counted.map((x) => x.start))];
    (going.length > 0 ? view.waiting : view.maybe).push({ id, name, className, role, starts });
  }
  for (const list of [view.waiting, view.maybe]) {
    list.sort(
      (a, b) =>
        (a.role ? ORDER[a.role] : 3) - (b.role ? ORDER[b.role] : 3) || a.name.localeCompare(b.name),
    );
  }
  return view;
}
