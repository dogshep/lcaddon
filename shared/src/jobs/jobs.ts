import { ABILITIES, type MARKS } from '../game-data/abilities.ts';
import type { ClassName, Person, Role } from '../types.ts';

/** One thing that needs named people, such as "Interrupt Shriek". */
export interface Job {
  id: string;
  /** Empty means the whole raid, all night. */
  boss: string;
  name: string;
  /** An ability's id, or null when anyone can do it. */
  need: string | null;
  /** A class or role to try first. */
  prefer: ClassName | Role | null;
  /** How many people it takes. */
  count: number;
  /** People take turns: first, second, third. */
  inOrder: boolean;
  mark: (typeof MARKS)[number] | null;
  tip: string;
  /** Added on one night only, so a newer job list does not remove it. */
  tonight?: boolean;
}

/** A raid's own copy of its jobs, and who does them. */
export interface RaidJobs {
  jobs: Job[];
  /** One entry per place, by job. `null` is an open place. */
  people: Record<string, (string | null)[]>;
}

/** `version` goes up with each save, so two officers can't overwrite each other. */
export interface SavedJobs extends RaidJobs {
  version: number;
}

/** The usual jobs for one kind of raid. */
export interface JobList {
  typeId: string;
  on: boolean;
  jobs: Job[];
  /** Null until it is saved for the first time. */
  version: string | null;
}

/** Who had each job, by job. */
export type JobsBefore = Record<string, (string | null)[]>;

export const abilityOf = (job: Job) => ABILITIES.find((a) => a.id === job.need) ?? null;

/** Whether someone can do a job, as far as the tool knows. */
export function canDo(job: Job, person: Pick<Person, 'className' | 'role'>): boolean {
  if (!person.className) return false;
  const ability = abilityOf(job);
  if (!ability) return true;
  return ability.role
    ? person.role === ability.role
    : !!ability.classes?.includes(person.className);
}

/** Who could do a job, for when nobody in the raid can. */
export const whoCanDo = (job: Job) => {
  const ability = abilityOf(job);
  if (!ability) return 'anyone';
  return ability.role ? `a ${ability.role}` : (ability.classes ?? []).join(', ');
};

export const placesOf = (raid: RaidJobs, job: Job): (string | null)[] =>
  Array.from({ length: job.count }, (_, i) => raid.people[job.id]?.[i] ?? null);

/** Jobs by boss, in the order of each boss's first job. */
export function byBoss(jobs: Job[]): { boss: string; jobs: Job[] }[] {
  const groups = new Map<string, Job[]>();
  for (const job of jobs) groups.set(job.boss, [...(groups.get(job.boss) ?? []), job]);
  return [...groups].map(([boss, list]) => ({ boss, jobs: list }));
}

const fields = (job: Job) => [
  job.id,
  job.boss,
  job.name,
  job.need,
  job.prefer,
  job.count,
  job.inOrder,
  job.mark,
  job.tip,
];

/** Whether the usual list changed after the night copied it. */
export const listChanged = (raid: RaidJobs, list: Job[]) =>
  JSON.stringify(raid.jobs.filter((j) => !j.tonight).map(fields)) !==
  JSON.stringify(list.map(fields));

/** Switches a night to the usual list. People stay on jobs that are still there. */
export function switchToList(raid: RaidJobs, list: Job[]): RaidJobs {
  const jobs = [...list, ...raid.jobs.filter((j) => j.tonight)];
  return {
    jobs,
    people: Object.fromEntries(jobs.map((job) => [job.id, placesOf(raid, job)])),
  };
}

export const jobLabel = (job: Job) => (job.mark ? `${job.name} (${job.mark})` : job.name);
