import { easternDate, weekdayOf } from './schedule.ts';
import type { Night, Person, Raid, SaveEntry, Signup } from './types.ts';

const RESET_ZONE = 'America/Los_Angeles';
const RESET_HOUR = 7;
const TUESDAY = 2;
const THURSDAY = 4;
const HOUR_MS = 3_600_000;

/** The date of the Tuesday whose 7 AM Pacific reset started this raid week. */
export function weekOf(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RESET_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  // Shift the clock so the week turns at midnight, then step back to Tuesday.
  const day = new Date(
    Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) -
      RESET_HOUR * HOUR_MS,
  );
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() - TUESDAY + 7) % 7));
  return day.toISOString().slice(0, 10);
}

const isRaidNight = (iso: string) => [TUESDAY, THURSDAY].includes(weekdayOf(easternDate(iso)));

/**
 * Whether two nights of one kind of raid use the same softres.it sheet by default. Thursday
 * continues Tuesday's raid. Any other day is its own run, so old reserves must not follow it.
 */
export const sharesSheet = (a: string, b: string) =>
  weekOf(a) === weekOf(b) && isRaidNight(a) && isRaidNight(b);

/**
 * Whether two nights are one run of a kind of raid, with the same groups. Thursday continues
 * Tuesday. Any other day is its own run, unless officers gave both nights the same sheet.
 */
export function continuesRaid(a: Night, b: Night, typeId: string): boolean {
  const sheets = (night: Night) =>
    night.raids.flatMap((r) => (r.typeId === typeId ? (r.sheetId ?? r.sheetAside ?? []) : []));
  const runs = (night: Night) => night.raids.some((r) => r.typeId === typeId);
  if (!runs(a) || !runs(b) || weekOf(a.startTime) !== weekOf(b.startTime)) return false;
  return sharesSheet(a.startTime, b.startTime) || sheets(a).some((x) => sheets(b).includes(x));
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Finds where a character is saved this week, or null. The class tells apart a player's
 * characters. Raids of one type with the same name are the same save, so the caller renames the
 * raids of separate runs first.
 */
export function savedRaid(saves: SaveEntry[], person: Signup, raid: Raid): string | null {
  const own = saves.filter(
    (s) => s.id === person.id && s.className === person.className && s.typeId === raid.typeId,
  );
  return (own.find((s) => sameName(s.raid, raid.name)) ?? own[0])?.raid ?? null;
}

export type SaveState = 'here' | 'elsewhere' | null;

export function saveState(saves: SaveEntry[], person: Signup, raid: Raid): SaveState {
  const name = savedRaid(saves, person, raid);
  return name === null ? null : sameName(name, raid.name) ? 'here' : 'elsewhere';
}

export const saveFor = (person: Person | Signup, raid: Raid, nightId: string): SaveEntry => ({
  id: person.id,
  className: person.className,
  typeId: raid.typeId,
  raid: raid.name,
  nightId,
});
