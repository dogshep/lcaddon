import {
  type Backups,
  type CharacterNames,
  isTenManNight,
  type Night,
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
