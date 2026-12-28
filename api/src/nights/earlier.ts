import { type Night, placedIds } from '@raid/shared';
import type { Services } from '../services.ts';
import type { RostersRecord } from './records.ts';

/**
 * The newest nights before this one that have saved rosters, newest first. Only nights with a raid
 * of the same size count, so a 10-player raid on Sunday does not push out Thursday's.
 */
export async function earlierNights(
  s: Services,
  night: Night,
  nights: Night[],
  most: number,
): Promise<Night[]> {
  const sizes = new Set(night.raids.map((r) => r.size));
  const before = nights
    .filter((n) => n.startTime < night.startTime && n.raids.some((r) => sizes.has(r.size)))
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
  const found: Night[] = [];
  for (const other of before) {
    if (found.length === most) break;
    const saved = await s.store.get<RostersRecord>('rosters', other.id);
    if (saved && placedIds(saved.value.rosters).size > 0) found.push(other);
  }
  return found;
}
