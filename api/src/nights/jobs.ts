import {
  characterKey,
  type Job,
  type JobsBefore,
  type Night,
  placesOf,
  type SavedJobs,
} from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { JobsShape, jobListFor } from '../job-lists.ts';
import type { Job as Request, Services } from '../services.ts';
import { check } from '../shapes.ts';
import { update, VersionConflict } from '../storage/store.ts';
import { getRaidNight, type RostersRecord } from './records.ts';

/** A night's jobs, by raid. */
type JobsRecord = Record<string, SavedJobs>;

interface NightJobs {
  saved: JobsRecord;
  lists: Record<string, Job[]>;
  before: Record<string, JobsBefore>;
  failed: boolean;
}

/** Who had each job the last time these raids ran. Raids of one type and name continue each other. */
async function jobsBefore(s: Services, night: Night, raids: Night['raids']) {
  const before: Record<string, JobsBefore> = {};
  if (raids.length === 0) return before;
  const earlier = (await s.store.list<Night>('night'))
    .map((x) => x.value)
    .filter((n) => n.startTime < night.startTime)
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
  for (const raid of raids) {
    const same = (r: Night['raids'][number]) =>
      r.typeId === raid.typeId && characterKey(r.name) === characterKey(raid.name);
    const last = earlier.find((n) => n.raids.some(same));
    const lastRaid = last?.raids.find(same);
    if (!last || !lastRaid) continue;
    const jobs = await s.store.get<JobsRecord>('assignments', last.id);
    before[raid.id] = jobs?.value[lastRaid.id]?.people ?? {};
  }
  return before;
}

/** The rosters matter more than the jobs, so a problem here must not hide the whole page. */
export async function jobsFor(s: Services, night: Night, officer: boolean): Promise<NightJobs> {
  try {
    const types = [...new Set(night.raids.map((r) => r.typeId))];
    const lists = new Map(
      (await Promise.all(types.map((id) => jobListFor(s, id)))).map((x) => [x.typeId, x]),
    );
    const raids = night.raids.filter((r) => lists.get(r.typeId)?.on);
    const none = { saved: {}, lists: {}, before: {}, failed: false };
    if (raids.length === 0) return none;
    const record = (await s.store.get<JobsRecord>('assignments', night.id))?.value ?? {};
    const saved = Object.fromEntries(
      raids.flatMap(({ id }) => (record[id] ? [[id, record[id]]] : [])),
    );
    if (!officer) return { ...none, saved };
    return {
      ...none,
      saved,
      lists: Object.fromEntries(raids.map((r) => [r.id, lists.get(r.typeId)?.jobs ?? []])),
      before: night.status === 'finished' ? {} : await jobsBefore(s, night, raids),
    };
  } catch (error) {
    s.log(error);
    return { saved: {}, lists: {}, before: {}, failed: true };
  }
}

const SaveShape = z.object({
  raidId: z.string(),
  /** The number of the save this was based on, or 0 for the first. */
  version: z.number().int().min(0),
  jobs: JobsShape,
  people: z.record(z.string(), z.array(z.string().max(80).nullable()).max(8)),
});

export async function saveJobs(s: Request, id: string, body: unknown) {
  const { raidId, version, jobs, people } = check(SaveShape, body);
  const { value: night } = await getRaidNight(s, id);
  const raid = night.raids.find((r) => r.id === raidId);
  if (!raid) throw new UserError(404, 'That raid is no longer part of this night');
  if (night.status === 'finished') throw new UserError(409, 'Reopen the night first');
  const roster = (await s.store.get<RostersRecord>('rosters', id))?.value;
  const inRaid = new Set(roster?.rosters.slots[raidId]?.map((x) => x?.id));
  const places = Object.fromEntries(jobs.map((job) => [job.id, placesOf({ jobs, people }, job)]));
  for (const job of jobs) {
    const names = (places[job.id] ?? []).filter((x) => x !== null);
    if (new Set(names).size < names.length) {
      throw new UserError(400, `Someone is in ${job.name} twice`);
    }
  }
  await update<JobsRecord>(s.store, 'assignments', id, {}, (record) => {
    const before = record[raidId];
    if ((before?.version ?? 0) !== version) throw new VersionConflict();
    // Someone who left the raid can stay in a job they had, so the page can say who is missing.
    const had = new Set(Object.values(before?.people ?? {}).flat());
    for (const person of Object.values(places).flat()) {
      if (person && !inRaid.has(person) && !had.has(person)) {
        throw new UserError(409, `Someone with a job is no longer in ${raid.name}`);
      }
    }
    return { ...record, [raidId]: { jobs, people: places, version: version + 1 } };
  });
  const all = Object.values(places).flat();
  const filled = all.filter((x) => x && inRaid.has(x)).length;
  s.did(`saved the jobs in ${raid.name}, with ${filled} of ${all.length} filled`, night);
}
