import { type SpecIcon, specIcon } from './game-data/spec-icons.ts';
import { matchPeople } from './matching.ts';
import { raidTime, shortDate } from './schedule.ts';
import { pugNeeds, raidNotes } from './split/notes.ts';
import type { ClassName, Night } from './types.ts';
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
            people: here.map(({ name, spec, className }) => ({
              name,
              spec,
              className,
              icon: specIcon(className, spec),
            })),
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
