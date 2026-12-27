import { matchPeople } from './matching.ts';
import type { NightView } from './view.ts';

/** Quotes a value, and stops a name such as "=1+1" from running as a formula in Excel. */
const cell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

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
];

/** One row for each roster spot filled, then one for each person without a spot. */
export function nightCsv(view: NightView): string {
  const everyone = [...view.signups, ...view.gone];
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
      entries.flatMap((p) => p.reserves.map((r) => r.item)).join('; '),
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
  const rest = view.signups
    .filter((p) => !placed.has(p.id))
    .map((p) => row(p.id, [...bySheet.keys()], ['Not in a raid', '', ''], ''));
  // The mark at the start makes Excel read accents correctly.
  return `\uFEFF${[HEAD, ...rows, ...rest].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
