import { ABILITIES, CLASS_NAMES, type JobList, MARKS, RAID_TYPES } from '@raid/shared';
import { z } from 'zod';
import { UserError } from './errors.ts';
import type { Job as Request, Services } from './services.ts';
import { check } from './shapes.ts';

const JobShape = z.object({
  id: z.string().regex(/^[\w-]{1,40}$/),
  boss: z.string().trim().max(60),
  name: z.string().trim().min(1).max(60),
  need: z.enum(ABILITIES.map((a) => a.id) as [string, ...string[]]).nullable(),
  prefer: z.enum([...CLASS_NAMES, 'tank', 'healer', 'melee', 'ranged']).nullable(),
  count: z.number().int().min(1).max(8),
  inOrder: z.boolean(),
  mark: z.enum(MARKS).nullable(),
  tip: z.string().trim().max(120),
  tonight: z.boolean().optional(),
});
export const JobsShape = z
  .array(JobShape)
  .max(150)
  .refine((jobs) => new Set(jobs.map((j) => j.id)).size === jobs.length, 'a job is there twice');

interface ListRecord {
  on: boolean;
  jobs: JobList['jobs'];
}

export async function jobListFor(s: Services, typeId: string): Promise<JobList> {
  const saved = await s.store.get<ListRecord>('jobs', typeId);
  return {
    typeId,
    on: saved?.value.on ?? false,
    jobs: saved?.value.jobs ?? [],
    version: saved?.version ?? null,
  };
}

export const view = (s: Services): Promise<JobList[]> =>
  Promise.all(RAID_TYPES.map((type) => jobListFor(s, type.id)));

const ListShape = z.object({ version: z.string().nullable(), on: z.boolean(), jobs: JobsShape });

export async function save(s: Request, typeId: string, body: unknown): Promise<JobList[]> {
  const type = RAID_TYPES.find((t) => t.id === typeId);
  if (!type) throw new UserError(404, 'There is no such raid');
  const { version, on, jobs } = check(ListShape, body);
  const before = await jobListFor(s, typeId);
  await s.store.put<ListRecord>('jobs', typeId, { on, jobs }, version);
  const parts: string[] = [];
  if (before.on !== on) parts.push(`turned jobs ${on ? 'on' : 'off'} for ${type.name}`);
  if (JSON.stringify(before.jobs) !== JSON.stringify(jobs)) {
    parts.push(`changed the job list for ${type.name}, which now has ${jobs.length}`);
  }
  if (parts.length > 0) s.did(parts.join('; '));
  return view(s);
}
