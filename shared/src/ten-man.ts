import { joinByName, type NightRecord } from './attendance.ts';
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
}

export const isTenManNight = (night: Night) =>
  !night.lootOnly && night.raids.some((r) => r.size === SIZE);

const ORDER: Record<Role, number> = { tank: 0, healer: 1, melee: 2, ranged: 2 };

const comes = (p: Signup) => p.status === 'going' || p.status === 'late';

/** Who signed up for a 10-player raid and has no spot in any. `week` is one raid week's nights. */
export function tenManWaiting(week: NightRecord[], characters: CharacterNames): TenManView {
  const records = week
    .filter((r) => isTenManNight(r.night))
    .sort((a, b) => a.night.startTime.localeCompare(b.night.startTime));
  const joined = joinByName(records, characters);
  const rowOf = (p: Signup) => joined.get(playerOf(p)) ?? playerOf(p);
  const placed = new Set<string>();
  const signups = new Map<string, { signup: Signup; start: string }[]>();
  let withRosters = 0;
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
  const view: TenManView = { nights: records.length, withRosters, waiting: [], maybe: [] };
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
