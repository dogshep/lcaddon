import { characterKey, type MatchResult } from './matching.ts';
import type { Raid, Sheet, Slots } from './types.ts';

export interface Reserver {
  /** The person's id, or one made from the character when nobody signed up as them. */
  id: string;
  name: string;
  className: string | null;
}

export interface ReserveRow {
  itemId: number;
  item: string;
  boss: string;
  /** People, not spots: someone who is in two raids counts once. */
  total: number;
  /** By raid id. A raid nobody reserved the item for is left out. */
  raids: Record<string, Reserver[]>;
  /** Everyone who reserved it and is in no raid that uses the sheet. */
  outside: Reserver[];
}

/** Every reserved item, with who wants it in each raid. */
export function reserveRows(night: {
  raids: Raid[];
  slots: Record<string, Slots>;
  sheets: { id: string; result: MatchResult }[];
  /** People who hold no spot even if they are on a roster, such as those who cancelled. */
  away: Set<string>;
  /** People who are coming, or could still be asked. The others are not counted at all. */
  coming: Set<string>;
}): ReserveRow[] {
  const rows = new Map<number, ReserveRow & { people: Set<string> }>();
  for (const { id: sheetId, result } of night.sheets) {
    const raids = night.raids.filter((r) => r.sheetId === sheetId);
    const reservers = [
      ...result.people
        .filter((p) => night.coming.has(p.id))
        .map((p) => ({
          who: { id: p.id, name: p.name, className: p.className },
          reserves: p.reserves,
          places: night.away.has(p.id)
            ? []
            : raids.filter((r) => night.slots[r.id]?.some((s) => s?.id === p.id)),
        })),
      ...result.unmatched.map((u) => ({
        who: {
          id: `character:${characterKey(u.character)}`,
          name: u.character,
          className: u.className,
        },
        reserves: u.reserves,
        places: [],
      })),
    ];
    for (const { who, reserves, places } of reservers) {
      for (const { itemId, item, boss } of reserves) {
        const row = rows.get(itemId) ?? {
          itemId,
          item,
          boss,
          total: 0,
          raids: {},
          outside: [],
          people: new Set<string>(),
        };
        rows.set(itemId, row);
        row.people.add(who.id);
        const add = (list: Reserver[]) =>
          list.some((x) => x.id === who.id) ? list : [...list, who];
        for (const raid of places) row.raids[raid.id] = add(row.raids[raid.id] ?? []);
        if (places.length === 0) row.outside = add(row.outside);
      }
    }
  }
  return [...rows.values()].map(({ people, ...row }) => ({ ...row, total: people.size }));
}

/**
 * How many people reserved, counted as softres.it does so the two can be compared. That includes
 * people who are not coming, whom the table leaves out.
 */
export const howManyReserved = (sheets: Pick<Sheet, 'reserves'>[]): number =>
  new Set(sheets.flatMap((s) => s.reserves.map((r) => characterKey(r.character)))).size;

/** `item`, `total`, `outside` or a raid's id. */
export interface ReserveSort {
  by: string;
  down: boolean;
}

/** Items with the same number stay in alphabetical order, whichever way the numbers go. */
export function sortReserves(rows: ReserveRow[], { by, down }: ReserveSort): ReserveRow[] {
  const number = (row: ReserveRow) =>
    by === 'total'
      ? row.total
      : by === 'outside'
        ? row.outside.length
        : (row.raids[by]?.length ?? 0);
  const way = down ? -1 : 1;
  return [...rows].sort((a, b) =>
    by === 'item'
      ? way * a.item.localeCompare(b.item)
      : way * (number(a) - number(b)) || a.item.localeCompare(b.item),
  );
}

export function findReserves(rows: ReserveRow[], text: string): ReserveRow[] {
  const wanted = text.trim().toLowerCase();
  return rows.filter((row) => row.item.toLowerCase().includes(wanted));
}
