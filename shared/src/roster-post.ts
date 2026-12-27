import { type SpecIcon, specIcon } from './game-data/spec-icons.ts';
import { byBoss, jobLabel, placesOf } from './jobs/jobs.ts';
import { matchPeople } from './matching.ts';
import { raidTime, shortDate } from './schedule.ts';
import { pugNeeds, raidNotes } from './split/notes.ts';
import type { ClassName, Night, Signup } from './types.ts';
import type { NightView } from './view.ts';

export interface PostedPerson {
  name: string;
  className: ClassName | null;
  spec: string | null;
  icon: SpecIcon | null;
}

/** What the rosters look like in Discord, before it is drawn. */
export interface RosterPost {
  title: string;
  status: string;
  raids: {
    name: string;
    about: string;
    pugs: string | null;
    /** Only groups with someone in them. */
    groups: { name: string; people: PostedPerson[]; open: number }[];
  }[];
}

const posted = ({ name, spec, className }: Signup): PostedPerson => ({
  name,
  spec,
  className,
  icon: specIcon(className, spec),
});

/** Titles usually hold the date already. */
export const nightLabel = ({ title, startTime }: Pick<Night, 'title' | 'startTime'>) =>
  title.includes(shortDate(startTime)) ? title : `${title}, ${shortDate(startTime)}`;

export function rosterPost(
  view: Pick<NightView, 'night' | 'signups' | 'gone' | 'rosters'>,
): RosterPost {
  const { night, rosters } = view;
  const people = new Map(
    matchPeople([...view.signups, ...view.gone], [], {}).people.map((p) => [p.id, p]),
  );
  return {
    title: nightLabel(night),
    status: night.status === 'open' ? 'Rosters may still change.' : 'Rosters are final.',
    raids: night.raids.map((raid) => {
      const spots = Array.from({ length: raid.size }, (_, i) =>
        people.get(rosters.slots[raid.id]?.[i]?.id ?? ''),
      );
      const members = spots.flatMap((p) => p ?? []);
      const needs = pugNeeds(raidNotes(raid, members, []));
      return {
        name: raid.name,
        about: `${raidTime(raid.startTime)}, ${members.length} of ${raid.size}`,
        pugs: members.length < raid.size ? needs.join(', ') : null,
        groups: Array.from({ length: Math.ceil(raid.size / 5) }, (_, g) => {
          const group = spots.slice(g * 5, g * 5 + 5);
          const here = group.flatMap((p) => p ?? []);
          return {
            name: `Group ${g + 1}`,
            people: here.map(posted),
            open: group.length - here.length,
          };
        }).filter((group) => group.people.length > 0),
      };
    }),
  };
}

/** The same rosters in words, for people who can't see the picture. */
export const rosterWords = (post: RosterPost) =>
  post.raids
    .map((raid) =>
      [
        `${raid.name}, ${raid.about}`,
        ...raid.groups.map((g) => `${g.name}: ${g.people.map((p) => p.name).join(', ')}`),
      ].join('. '),
    )
    .join('. ');

/** What the boss jobs look like in Discord, before they are drawn. */
export interface JobsPost {
  title: string;
  raids: {
    name: string;
    bosses: {
      name: string;
      jobs: {
        name: string;
        tip: string;
        inOrder: boolean;
        /** `null` is an open place. */
        people: (PostedPerson | null)[];
      }[];
    }[];
  }[];
}

/** The saved jobs of the raids where someone has one, or null if there are none. */
export function jobsPost(
  view: Pick<NightView, 'night' | 'signups' | 'gone' | 'rosters' | 'jobs'>,
): JobsPost | null {
  const people = new Map([...view.signups, ...view.gone].map((p) => [p.id, p]));
  const raids = view.night.raids.flatMap((raid) => {
    const saved = view.jobs[raid.id];
    if (!saved) return [];
    const inRaid = new Set(view.rosters.slots[raid.id]?.map((slot) => slot?.id));
    const bosses = byBoss(saved.jobs).map(({ boss, jobs }) => ({
      name: boss || 'Whole raid',
      jobs: jobs.map((job) => ({
        name: jobLabel(job),
        tip: job.tip,
        inOrder: job.inOrder,
        people: placesOf(saved, job).map((id) => {
          const person = id && inRaid.has(id) ? people.get(id) : undefined;
          return person ? posted(person) : null;
        }),
      })),
    }));
    const anyone = bosses.some((b) => b.jobs.some((j) => j.people.some((p) => p)));
    return anyone ? [{ name: raid.name, bosses }] : [];
  });
  return raids.length > 0 ? { title: nightLabel(view.night), raids } : null;
}

/** The same jobs in words, for people who can't see the picture. */
export const jobsWords = (post: JobsPost) =>
  post.raids
    .map((raid) =>
      [
        `Jobs in ${raid.name}`,
        ...raid.bosses.map(
          (boss) =>
            `${boss.name}: ${boss.jobs
              .map((job) => `${job.name}, ${job.people.map((p) => p?.name ?? 'open').join(', ')}`)
              .join('; ')}`,
        ),
      ].join('. '),
    )
    .join('. ');
