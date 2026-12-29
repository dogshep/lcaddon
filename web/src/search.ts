import {
  findReserves,
  type NightView,
  type Person,
  type Raid,
  type ReserveRow,
  type Rosters,
} from '@raid/shared';
import { raidTime } from './format.ts';

const has = (text: string | null | undefined, wanted: string) =>
  text?.toLowerCase().includes(wanted) ?? false;

/** What the one search on a raid night leaves in each list. */
export interface Found {
  /** People whose name or character fits, those with a spot first. */
  people: Person[];
  /** Items that fit, and items a person who fits reserved. */
  rows: ReserveRow[];
  /** The people who fit, and everyone who reserved an item that fits. */
  signups: Person[];
  /** Whether someone who reserved without signing up fits. */
  fits: (character: string, itemIds: number[]) => boolean;
}

/** Null when nothing is typed, so everything shows. */
export function search(
  text: string,
  night: { signups: Person[]; rows: ReserveRow[]; placed: Set<string> },
): Found | null {
  const wanted = text.trim().toLowerCase();
  if (!wanted) return null;
  const { signups, rows, placed } = night;
  const people = signups
    .filter((p) => has(p.name, wanted) || has(p.character, wanted) || has(p.addedAs, wanted))
    .sort((a, b) => Number(placed.has(b.id)) - Number(placed.has(a.id)));
  const named = new Set(people.map((p) => p.id));
  const items = new Set(findReserves(rows, wanted).map((row) => row.itemId));
  const reservers = (row: ReserveRow) => [...Object.values(row.raids).flat(), ...row.outside];
  return {
    people,
    rows: rows.filter(
      (row) =>
        items.has(row.itemId) || reservers(row).some((p) => named.has(p.id) || has(p.name, wanted)),
    ),
    signups: signups.filter((p) => named.has(p.id) || p.reserves.some((r) => items.has(r.itemId))),
    fits: (character, itemIds) => has(character, wanted) || itemIds.some((id) => items.has(id)),
  };
}

/** The raids a person has a spot in. */
export const raidsOf = (id: string, raids: Raid[], rosters: Rosters) =>
  raids.flatMap((raid) => {
    const index = rosters.slots[raid.id]?.findIndex((s) => s?.id === id) ?? -1;
    return index < 0 ? [] : [{ raid, group: Math.floor(index / 5) + 1 }];
  });

/** Where a person is tonight, to put after their name. */
export function whereIs(person: Person, night: NightView['night'], rosters: Rosters): string {
  const spots = raidsOf(person.id, night.raids, rosters);
  if (spots.length > 0) {
    return spots
      .map(({ raid, group }) => `${raid.name}, group ${group}, at ${raidTime(raid.startTime)}`)
      .join('; ');
  }
  if (person.status === 'absent') return 'signed up as not coming';
  const split = Object.values(rosters.slots).some((slots) => slots.some(Boolean));
  return split ? 'not in a raid' : 'signed up, and the raids are not split yet';
}
