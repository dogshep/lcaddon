import { matchPeople } from './matching.ts';
import type { NightView } from './view.ts';

const HEAD = [
  'Raid',
  'Group',
  'Spot',
  'Name',
  'Character',
  'Class',
  'Spec',
  'Role',
  'Signup',
  'Raided',
  'Reserves',
  'Planner ID',
];
export const PLANNER_COLUMNS = HEAD.length;

/**
 * A heading, one row for each filled roster spot, then the people who filled in and those
 * without a spot. The last cell says whose row it is.
 */
export function nightRows(view: NightView): (string | number)[][] {
  const everyone = [...view.signups, ...view.gone, ...(view.filledIn ?? [])];
  const bySheet = new Map(
    view.sheets.map((s) => [s.id, matchPeople(everyone, s.reserves, view.matches).people]),
  );
  const row = (id: string, sheetIds: string[], place: (string | number)[], raided: string) => {
    const entries = sheetIds.flatMap((s) => bySheet.get(s)?.find((p) => p.id === id) ?? []);
    const signup = everyone.find((p) => p.id === id);
    return [
      ...place,
      signup?.name ?? '',
      entries.find((p) => p.character)?.character ?? '',
      signup?.className ?? '',
      signup?.spec ?? '',
      signup?.role ?? '',
      signup?.status ?? '',
      raided,
      entries.flatMap((p) => p.reserves.map((r) => r.item)).join(' | '),
      id,
    ];
  };
  const placed = new Set<string>();
  const rows = view.night.raids.flatMap((raid) =>
    (view.rosters.slots[raid.id] ?? []).flatMap((slot, i) => {
      if (!slot) return [];
      placed.add(slot.id);
      const came = view.night.raided?.[raid.id];
      const raided = came ? (came.includes(slot.id) ? 'yes' : 'no') : '';
      const place = [raid.name, Math.floor(i / 5) + 1, (i % 5) + 1];
      return [row(slot.id, raid.sheetId ? [raid.sheetId] : [], place, raided)];
    }),
  );
  const filled = view.night.raids.flatMap((raid) => {
    const roster = new Set(view.rosters.slots[raid.id]?.map((slot) => slot?.id));
    return (view.night.raided?.[raid.id] ?? [])
      .filter((id) => !roster.has(id))
      .map((id) => {
        placed.add(id);
        return row(id, raid.sheetId ? [raid.sheetId] : [], [raid.name, 'Filled in', ''], 'yes');
      });
  });
  const rest = view.signups
    .filter((p) => !placed.has(p.id))
    .map((p) => row(p.id, [...bySheet.keys()], ['Not in a raid', '', ''], ''));
  return [HEAD, ...rows, ...filled, ...rest];
}
