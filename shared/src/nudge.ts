import { nightLabel } from './roster-post.ts';
import { raidTime } from './schedule.ts';
import type { Night } from './types.ts';

export interface Nudge {
  /** `signup` asks for a signup, `reserves` for soft reserves. */
  about: 'signup' | 'reserves';
  night: Pick<Night, 'title' | 'startTime'>;
  people: { id: string; name: string }[];
  /** Discord user IDs, by person. */
  tags: Record<string, string>;
  /** Where to sign up or reserve. */
  links: string[];
}

/** A message for an officer to paste in Discord, where `<@ID>` tags that person. */
export function nudgeText({ about, night, people, tags, links }: Nudge): string {
  // A name is free text, so on its own it must never be able to tag anyone, such as @everyone.
  const who = people.map(({ id, name }) =>
    tags[id] ? `<@${tags[id]}>` : name.replace(/[@<>]/g, ''),
  );
  const raid = `${nightLabel(night)}, ${raidTime(night.startTime)}`;
  const text =
    about === 'signup'
      ? `We don't have your signup for ${raid}. Can you make it? Please ${links.length > 0 ? 'sign up' : 'answer here'} either way`
      : `You're signed up for ${raid}, but have no soft reserves yet`;
  return `${who.join(' ')} ${text}${links.length > 0 ? `: ${links.join(' ')}` : '.'}`;
}
