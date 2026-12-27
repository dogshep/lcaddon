import type { Person } from '../types.ts';
import {
  abilityOf,
  byBoss,
  canDo,
  type Job,
  type JobsBefore,
  placesOf,
  type RaidJobs,
} from './jobs.ts';
import { cheapestMatch } from './match.ts';

// Each cost outweighs everything below it, so the order here is the order of importance.
const IMPOSSIBLE = 1e13;
const LEFT_OPEN = 1e10;
const NEW_TO_JOB = 1e7;
const NOT_PREFERRED = 1e5;
const BUSY_ALREADY = 5e4;
const PER_JOB = 100;
const OTHER_TURN = 0.5;

interface Place {
  job: Job;
  index: number;
}

/**
 * Finds people for the open places of one raid. People who already have a job keep it.
 * `members` are those on the raid's roster, in roster order. People in `away` cancelled, so they
 * get nothing new.
 */
export function fillJobs(
  raid: RaidJobs,
  members: Pick<Person, 'id' | 'className' | 'role'>[],
  away: Set<string>,
  before: JobsBefore,
): RaidJobs {
  const inRaid = new Set(members.map((p) => p.id));
  const people: Record<string, (string | null)[]> = {};
  for (const job of raid.jobs) {
    people[job.id] = placesOf(raid, job).map((id) => (id && inRaid.has(id) ? id : null));
  }
  const free = members.filter((p) => !away.has(p.id));
  const load = new Map<string, number>();
  const count = (id: string) => load.set(id, (load.get(id) ?? 0) + 1);
  for (const id of Object.values(people).flat()) if (id) count(id);

  /** Tanks and healers have their hands full. */
  const busy = (job: Job, person: (typeof free)[number]) =>
    person.role === 'tank'
      ? job.need !== 'tank'
      : person.role === 'healer' && abilityOf(job)?.healersLast;

  const cost = ({ job, index }: Place, person: (typeof free)[number]) => {
    const had = before[job.id] ?? [];
    return (
      (had.includes(person.id) ? (had[index] === person.id ? 0 : OTHER_TURN) : NEW_TO_JOB) +
      (job.prefer && job.prefer !== person.className && job.prefer !== person.role
        ? NOT_PREFERRED
        : 0) +
      (busy(job, person) ? BUSY_ALREADY : 0) +
      (load.get(person.id) ?? 0) * PER_JOB +
      members.indexOf(person)
    );
  };
  const give = ({ job, index }: Place, id: string) => {
    (people[job.id] as (string | null)[])[index] = id;
    count(id);
  };

  for (const { jobs } of byBoss(raid.jobs)) {
    const open = () =>
      jobs.flatMap((job) =>
        (people[job.id] ?? []).flatMap((id, index): Place[] => (id ? [] : [{ job, index }])),
      );
    const jobsHere = (id: string) => jobs.filter((job) => people[job.id]?.includes(id));

    const places = open();
    const unused = free.filter((p) => jobsHere(p.id).length === 0);
    const match = cheapestMatch(
      places.map((place) => [
        ...unused.map((p) => (canDo(place.job, p) ? cost(place, p) : IMPOSSIBLE)),
        // One spare column per place, for leaving it open.
        ...places.map(() => LEFT_OPEN),
      ]),
    );
    places.forEach((place, i) => {
      const person = unused[match[i] ?? -1];
      if (person) give(place, person.id);
    });

    // Someone has to do two things here. Tanks are busy enough.
    for (const place of open()) {
      if (place.job.need === 'tank') continue;
      const [best] = free
        .filter((p) => canDo(place.job, p))
        .map((p) => ({ p, here: jobsHere(p.id) }))
        .filter(({ here }) => !here.some((j) => j === place.job || j.need === 'tank'))
        .sort((a, b) => a.here.length - b.here.length || cost(place, a.p) - cost(place, b.p));
      if (best) give(place, best.p.id);
    }
  }
  return { jobs: raid.jobs, people };
}
