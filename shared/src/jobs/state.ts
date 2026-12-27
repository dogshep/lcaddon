import type { Person } from '../types.ts';
import { byBoss, canDo, type Job, placesOf, type RaidJobs } from './jobs.ts';

export interface JobPlace {
  /** Null while the place is open. */
  id: string | null;
  /** Who had it before leaving the raid. */
  lost: string | null;
  /** On the roster, but no longer coming. */
  away: boolean;
  /** Can't do the job, as far as the tool knows. */
  unusual: boolean;
  /** Also has another job on this boss. */
  doubled: boolean;
}

/** Compares a job's people with the raid's roster as it is now. */
export function jobPlaces(
  raid: RaidJobs,
  job: Job,
  members: Map<string, Pick<Person, 'className' | 'role'>>,
  away: Set<string>,
): JobPlace[] {
  const others = raid.jobs.filter((j) => j !== job && j.boss === job.boss);
  return placesOf(raid, job).map((id) => {
    const person = id ? members.get(id) : undefined;
    if (!id || !person) return { id: null, lost: id, away: false, unusual: false, doubled: false };
    return {
      id,
      lost: null,
      away: away.has(id),
      unusual: !canDo(job, person),
      doubled: job.boss !== '' && others.some((j) => placesOf(raid, j).includes(id)),
    };
  });
}

/** One person's jobs in a raid, such as "Kathris: Interrupt Shriek, turn 2". */
export function jobsOf(raid: RaidJobs, person: string): string[] {
  return byBoss(raid.jobs).flatMap(({ boss, jobs }) =>
    jobs.flatMap((job) => {
      const index = placesOf(raid, job).indexOf(person);
      if (index < 0) return [];
      const turn = job.inOrder ? `, turn ${index + 1}` : '';
      return [`${boss ? `${boss}: ` : ''}${jobLabel(job)}${turn}${job.tip ? `. ${job.tip}` : ''}`];
    }),
  );
}

export const jobLabel = (job: Job) => (job.mark ? `${job.name} (${job.mark})` : job.name);

/** One place in one job. The in-game addon will read these too. */
export interface JobRow {
  boss: string;
  job: string;
  /** Null unless people take turns. */
  turn: number | null;
  mark: string | null;
  /** Null while the place is open. */
  person: string | null;
  tip: string;
}

export const jobRows = (raid: RaidJobs, inRaid: (id: string) => boolean): JobRow[] =>
  byBoss(raid.jobs).flatMap(({ boss, jobs }) =>
    jobs.flatMap((job) =>
      placesOf(raid, job).map((id, i) => ({
        boss,
        job: job.name,
        turn: job.inOrder ? i + 1 : null,
        mark: job.mark,
        person: id && inRaid(id) ? id : null,
        tip: job.tip,
      })),
    ),
  );

/** The jobs as plain text for chat. An invisible space after each @ keeps Discord from pinging. */
export function jobsText(raid: RaidJobs, nameOf: (id: string) => string | null): string {
  return byBoss(raid.jobs)
    .map(({ boss, jobs }) =>
      [
        boss || 'Whole raid',
        ...jobs.map((job) => {
          const names = placesOf(raid, job).map((id, i) => {
            const name = (id && nameOf(id)) || 'open';
            return job.inOrder ? `${i + 1}. ${name}` : name;
          });
          return `- ${jobLabel(job)}: ${names.join(', ')}${job.tip ? ` (${job.tip})` : ''}`;
        }),
      ].join('\n'),
    )
    .join('\n\n')
    .replaceAll('@', '@\u200b');
}
