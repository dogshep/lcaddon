import { type SpecIcon, specIcon } from './game-data/spec-icons.ts';
import { matchPeople } from './matching.ts';
import { raidTime, shortDate } from './schedule.ts';
import { pugNeeds, raidNotes } from './split/notes.ts';
import type { Night } from './types.ts';
import type { NightView } from './view.ts';

export interface PostedPerson {
  name: string;
  /** Such as "Holy Paladin", or null when the signup does not say. */
  spec: string | null;
  icon: SpecIcon | null;
}

/** What the rosters look like in Discord, before Discord's own formatting. */
export interface RosterPost {
  title: string;
  status: string;
  raids: {
    name: string;
    about: string;
    pugs: string | null;
    /** Only groups with someone in them. */
    groups: { name: string; people: PostedPerson[] }[];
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
        groups: Array.from({ length: Math.ceil(raid.size / 5) }, (_, g) => ({
          name: `Group ${g + 1}`,
          people: spots
            .slice(g * 5, g * 5 + 5)
            .flatMap((p) => p ?? [])
            .map(({ name, spec, className }) => ({
              name,
              spec: [spec, className].filter(Boolean).join(' ') || null,
              icon: specIcon(className, spec),
            })),
        })).filter((group) => group.people.length > 0),
      };
    }),
  };
}
