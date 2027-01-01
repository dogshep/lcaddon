import { type CharacterNames, inGameName, tidyName } from './characters.ts';
import { jobRows } from './jobs/state.ts';
import { matchPeople } from './matching.ts';
import { nightLabel } from './roster-post.ts';
import { placedIds } from './rosters.ts';
import { canRaid } from './split/split.ts';
import type { Person, Raid } from './types.ts';
import type { NightView } from './view.ts';

const line = (...fields: (string | number | null)[]) =>
  fields.map((f) => tidyName(String(f ?? '').replace(/[;|\r\n]+/g, ' '))).join(';');

/**
 * The saved rosters and reserves as text for the Last Call addon.
 * The format is described in specs/004-in-game-addon/contracts/night-text.md.
 */
export function nightText(
  view: Pick<NightView, 'night' | 'signups' | 'gone' | 'rosters' | 'sheets' | 'matches' | 'jobs'>,
  names: CharacterNames,
  now: Date,
): string {
  const { night, rosters, sheets } = view;
  const { people: everyone } = matchPeople(
    [...view.signups, ...view.gone],
    sheets.flatMap((s) => s.reserves),
    view.matches,
  );
  const people = new Map(everyone.map((p) => [p.id, p]));
  // A question mark tells the addon that this is only the signup name.
  const nameOf = (p: Person) => inGameName(p, names) ?? `?${p.character ?? p.name}`;
  const who = (p: Person) => [nameOf(p), p.className, p.spec, p.role];
  const time = (at: string | Date) => `${new Date(at).toISOString().slice(0, 19)}Z`;

  const jobLines = (raid: Raid, r: number) => {
    const jobs = view.jobs[raid.id];
    if (!jobs) return [];
    const inRaid = new Set((rosters.slots[raid.id] ?? []).map((slot) => slot?.id));
    return jobRows(jobs, (id) => inRaid.has(id)).map((row) => {
      const person = people.get(row.person ?? '');
      const name = person ? nameOf(person) : null;
      return line('job', r + 1, row.boss, row.job, row.turn, row.mark, name, row.tip);
    });
  };

  const lines = [
    line('LASTCALL', 1),
    line('night', night.id, nightLabel(night), time(now), night.msOs ? 'msos' : 'sr'),
    ...night.raids.flatMap((raid, r) => [
      line('raid', r + 1, raid.name, raid.size, raid.sheetId),
      ...(rosters.slots[raid.id] ?? []).slice(0, raid.size).flatMap((slot, i) => {
        const person = people.get(slot?.id ?? '');
        return person ? [line('in', r + 1, Math.floor(i / 5) + 1, ...who(person))] : [];
      }),
      ...jobLines(raid, r),
    ]),
  ];
  const placed = placedIds(rosters);
  for (const person of everyone) {
    if (!placed.has(person.id) && canRaid(person)) lines.push(line('bench', ...who(person)));
  }
  for (const sheet of sheets) {
    lines.push(line('sheet', sheet.id, sheet.refreshedAt && time(sheet.refreshedAt)));
    for (const r of sheet.reserves) lines.push(line('res', sheet.id, r.itemId, r.character));
  }
  return [...lines, line('end', lines.length), ''].join('\n');
}
