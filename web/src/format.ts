import { GUILD_ZONE as ZONE } from '@raid/shared';

export { raidTime } from '@raid/shared';

/** People in alphabetical order, for lists to pick from. */
export const byName = <T extends { name: string }>(people: T[]): T[] =>
  [...people].sort((a, b) => a.name.localeCompare(b.name));

/** A day such as "Mon", for nights of the same week. */
export const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { timeZone: ZONE, weekday: 'short' });

/** That many minutes before a time, such as when invites start. */
export const before = (iso: string, minutes: number) =>
  new Date(new Date(iso).getTime() - minutes * 60_000).toISOString();

export const raidDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', {
    timeZone: ZONE,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

/** For a day such as "2026-12-29", which has no time zone of its own. */
export const calendarDate = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
  });

/** For a month such as "2024-06". */
export const monthName = (month: string) =>
  new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  });

export function ago(iso: string, now: number) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
