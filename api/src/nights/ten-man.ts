import {
  type Backups,
  type CharacterNames,
  isTenManNight,
  missedTenMan,
  type Night,
  playerOf,
  type Signup,
  type TenManView,
  tenManWaiting,
  weekOf,
} from '@raid/shared';
import type { Services } from '../services.ts';
import { nightRecords } from './attendance.ts';

/** `nights` is every night. The result is only for officers. */
export async function tenManFrom(
  s: Services,
  night: Night,
  nights: Night[],
  characters: CharacterNames,
  backups: Backups,
): Promise<TenManView | null> {
  if (night.status === 'finished' || !isTenManNight(night)) return null;
  const week = nights.filter(
    (other) => isTenManNight(other) && weekOf(other.startTime) === weekOf(night.startTime),
  );
  return tenManWaiting(await nightRecords(s, week), characters, backups);
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Marks the people on a 10-player night who got no 10-player spot the raid week before, so a split
 * puts them first. Other nights mark nobody.
 */
export async function missedMarker(
  s: Services,
  night: Night,
  nights: Night[],
  characters: CharacterNames,
): Promise<(people: Signup[]) => Signup[]> {
  if (night.status === 'finished' || !isTenManNight(night)) return (people) => people;
  const week = weekOf(new Date(Date.parse(night.startTime) - WEEK_MS).toISOString());
  const before = nights.filter((x) => isTenManNight(x) && weekOf(x.startTime) === week);
  const missed = missedTenMan(await nightRecords(s, before), characters, s.now());
  return (people) => people.map((x) => (missed.has(playerOf(x)) ? { ...x, missed: true } : x));
}
