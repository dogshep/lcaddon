import { attendance, joinByName, type NightRecord } from './attendance.ts';
import type { CharacterNames } from './characters.ts';
import { characterKey } from './matching.ts';
import type { ClassName } from './types.ts';
import { playerOf } from './types.ts';
import { weekOf } from './week.ts';

const WEEKS = 4;
const NEEDED = 2;

/** By person: raids before this time no longer make them a regular. */
export type Unlisted = Record<string, string>;

export interface MissingRegular {
  id: string;
  name: string;
  className: ClassName | null;
  /** How many of the counted weeks they raided. */
  weeks: number;
  /** They reserved, but didn't sign up. */
  reserved: boolean;
}

export interface MissingView {
  /** Weeks with a finished raid of this size that were counted, 4 at most. */
  weeks: number;
  regulars: MissingRegular[];
  /** People an officer took off, who would be listed otherwise. */
  unlisted: Pick<MissingRegular, 'id' | 'name' | 'className'>[];
}

/** Regulars who gave no answer at all for `tonight`. `finished` can hold any finished nights. */
export function missingRegulars(
  tonight: NightRecord,
  finished: NightRecord[],
  characters: CharacterNames,
  unlisted: Unlisted,
): MissingView {
  const sizes = new Set(tonight.night.raids.map((r) => r.size));
  const earlier = finished
    .filter((r) => r.night.id !== tonight.night.id)
    .filter((r) => r.night.startTime < tonight.night.startTime)
    .map((r) => ({
      ...r,
      night: { ...r.night, raids: r.night.raids.filter((raid) => sizes.has(raid.size)) },
    }))
    .filter((r) => r.night.raids.length > 0);
  const weeks = [...new Set(earlier.map((r) => weekOf(r.night.startTime)))].sort().slice(-WEEKS);
  const needed = Math.min(NEEDED, weeks.length);
  // With tonight in it, someone added by hand can be joined to who signed up tonight.
  const all = [...earlier, tonight];
  const joined = joinByName(all, characters);
  const answered = new Set(tonight.signups.map((p) => joined.get(playerOf(p)) ?? playerOf(p)));
  const reserves = tonight.sheets.flatMap((s) => s.reserves);
  const startOf = new Map(earlier.map((r) => [r.night.id, r.night.startTime]));

  const view: MissingView = { weeks: weeks.length, regulars: [], unlisted: [] };
  for (const { id, name, className, nights } of attendance(all, characters, null).players) {
    if (answered.has(id)) continue;
    const starts = Object.entries(nights).flatMap(([night, { result }]) => {
      const start = startOf.get(night);
      return start && result === 'raided' && weeks.includes(weekOf(start)) ? [start] : [];
    });
    const raided = new Set(starts.map(weekOf)).size;
    if (raided < needed) continue;
    const since = unlisted[id] ?? '';
    if (new Set(starts.filter((x) => x >= since).map(weekOf)).size < needed) {
      view.unlisted.push({ id, name, className });
      continue;
    }
    const character = characters[id] ? characterKey(characters[id]) : null;
    const reserved = reserves.some(
      (r) => r.playerId === id || (character !== null && characterKey(r.character) === character),
    );
    view.regulars.push({ id, name, className, weeks: raided, reserved });
  }
  return view;
}
