import { type SpecIcon, specIcon } from './game-data/spec-icons.ts';
import { byBoss, jobLabel, placesOf } from './jobs/jobs.ts';
import { matchPeople } from './matching.ts';
import { raidTime, shortDate } from './schedule.ts';
import { pugNeeds, raidNotes } from './split/notes.ts';
import type { ClassName, Night, Raid, Sheet, Signup } from './types.ts';
import type { NightView } from './view.ts';

export interface PostedPerson {
  name: string;
  className: ClassName | null;
  spec: string | null;
  icon: SpecIcon | null;
}

export interface RosterPerson extends PostedPerson {
  /** False only when their raid's sheet was read and has nothing from them. */
  reserved: boolean;
}

/** What the rosters look like in Discord, before it is drawn. */
export interface RosterPost {
  title: string;
  status: string;
  /** Where people reserve loot. */
  sheets: SheetLink[];
  /** Only set for MS > OS, so posts from before stay up to date. */
  loot?: string;
  raids: {
    name: string;
    about: string;
    pugs: string | null;
    /** Every group of the raid's size, so people see how many are still needed. */
    groups: { name: string; people: RosterPerson[]; open: number }[];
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

/** What the page and Discord call a night's loot rule when it isn't soft reserves. */
export const MS_OS_LINE = 'Loot: MS > OS';

export interface SheetLink {
  url: string;
  /** The raids it is for, or null if the night has only one sheet. */
  raids: string | null;
}

export function sheetLinks({
  night,
  sheets,
}: {
  night: Pick<Night, 'raids'>;
  sheets: Pick<Sheet, 'id'>[];
}): SheetLink[] {
  return sheets.map(({ id }) => ({
    url: `https://softres.it/raid/${id}`,
    raids:
      sheets.length > 1
        ? night.raids
            .filter((r) => r.sheetId === id)
            .map((r) => r.name)
            .join(', ')
        : null,
  }));
}

type RosterView = Pick<NightView, 'night' | 'signups' | 'gone' | 'rosters' | 'sheets' | 'matches'>;

/** Who signed up but has nothing on this raid's sheet. Nobody, if it has no sheet or it was never read. */
function withoutReserves(view: RosterView, raid: Raid): Set<string> {
  const sheet: Sheet | undefined = view.sheets.find((s) => s.id === raid.sheetId);
  if (!sheet?.refreshedAt) return new Set();
  // Someone with reserves on two characters may match neither, but they did reserve.
  const known = new Set(sheet.reserves.map((r) => r.playerId));
  return new Set(
    matchPeople(view.signups, sheet.reserves, view.matches)
      .people.filter((p) => p.reserves.length === 0 && !known.has(p.id))
      .map((p) => p.id),
  );
}

export function rosterPost(view: RosterView): RosterPost {
  const { night, rosters } = view;
  const people = new Map(
    matchPeople([...view.signups, ...view.gone], [], {}).people.map((p) => [p.id, p]),
  );
  return {
    title: nightLabel(night),
    status: night.status === 'open' ? 'Rosters may still change.' : 'Rosters are final.',
    sheets: sheetLinks(view),
    ...(night.msOs && { loot: MS_OS_LINE }),
    raids: night.raids.map((raid) => {
      const spots = Array.from({ length: raid.size }, (_, i) =>
        people.get(rosters.slots[raid.id]?.[i]?.id ?? ''),
      );
      const members = spots.flatMap((p) => p ?? []);
      const missing = withoutReserves(view, raid);
      const needs = pugNeeds(raidNotes(raid, members));
      return {
        name: raid.name,
        about: `${raidTime(raid.startTime)}, ${members.length} of ${raid.size}`,
        pugs: members.length < raid.size ? needs.join(', ') : null,
        groups: Array.from({ length: Math.ceil(raid.size / 5) }, (_, g) => {
          const group = spots.slice(g * 5, g * 5 + 5);
          const here = group.flatMap((p) => p ?? []);
          return {
            name: `Group ${g + 1}`,
            people: here.map((p) => ({ ...posted(p), reserved: !missing.has(p.id) })),
            open: group.length - here.length,
          };
        }),
      };
    }),
  };
}

/** The rosters of an earlier night, without what was only for getting ready for it. */
export function pastRosters(view: RosterView): RosterPost {
  const post = rosterPost({ ...view, sheets: [] });
  return { ...post, raids: post.raids.map((raid) => ({ ...raid, pugs: null })) };
}

/** The names with an X in the picture. */
export const withoutReservesIn = (raid: RosterPost['raids'][number]) =>
  raid.groups.flatMap((g) => g.people.filter((p) => !p.reserved).map((p) => p.name));

/** The same rosters in words, for people who can't see the picture. */
export const rosterWords = (post: RosterPost) =>
  post.raids
    .map((raid) => {
      const missing = withoutReservesIn(raid);
      return [
        `${raid.name}, ${raid.about}`,
        ...raid.groups
          .filter((g) => g.people.length > 0)
          .map((g) => `${g.name}: ${g.people.map((p) => p.name).join(', ')}`),
        ...(missing.length > 0 ? [`No soft reserves: ${missing.join(', ')}`] : []),
      ].join('. ');
    })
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
