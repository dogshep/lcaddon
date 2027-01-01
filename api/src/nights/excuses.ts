import { countsForAttendance, type Excuses, type Night, playerOf } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import type { Job } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { nightRecords } from './attendance.ts';
import { getRaidNight } from './records.ts';

const ExcuseShape = z.object({
  person: z.string().min(1).max(64),
  excused: z.boolean(),
  reason: z.string().trim().max(200).optional(),
});

/** The reason stays out of the activity log, so taking back an excuse leaves it nowhere. */
export async function saveExcuse(s: Job, id: string, body: unknown) {
  const { person, excused, reason } = check(ExcuseShape, body);
  const { value: night } = await getRaidNight(s, id);
  if (!night.raids.some(countsForAttendance)) {
    throw new UserError(400, 'Only a 20-player raid night counts, so there is nothing to excuse');
  }
  const name = await nameOf(s, person);
  await update<Excuses>(s.store, 'excuses', id, {}, (excuses) => {
    const { [person]: _, ...others } = excuses;
    return excused ? { ...others, [person]: reason ? { reason } : {} } : others;
  });
  s.did(excused ? `excused ${name}` : `took back the excuse for ${name}`, night);
}

/** They may be nowhere on this night, so any night will do. */
async function nameOf(s: Job, person: string) {
  const nights = await s.store.list<Night>('night');
  const records = await nightRecords(
    s,
    nights.map((n) => n.value),
  );
  const found = records
    .flatMap((r) => [...r.signups, ...r.known, ...r.filledIn, ...r.lockedSignups])
    .find((p) => p.id === person || playerOf(p) === person);
  if (!found) throw new UserError(404, 'The planner has never seen that person');
  return found.name;
}
