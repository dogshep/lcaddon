import { type CharacterNames, inGameName, tidyName } from './characters.ts';
import type { Person } from './types.ts';

/** Blizzard's WoW Forever armory for the Americas & Oceania. Full names are unique there. */
const ARMORY = 'https://worldofwarcraft.blizzard.com/en-us/forever/us/armory';

const search = (name: string) => `${ARMORY}?q=${encodeURIComponent(tidyName(name))}`;

/**
 * A character's page. It needs a first and a last name, and shows a server error for anything else,
 * so other names open the search.
 */
export function armoryLink(character: string): string {
  const words = tidyName(character).toLowerCase().split(' ');
  return words.length === 2
    ? `${ARMORY}/character/${encodeURIComponent(words.join('-'))}`
    : search(character);
}

/** The armory of someone on a night. A signup name can be anything, so it is only searched for. */
export function personArmory(
  person: Person,
  saved: CharacterNames,
  seen: CharacterNames = {},
): string {
  const known = inGameName(person, saved) ?? seen[person.id];
  return known ? armoryLink(known) : search(person.character ?? person.name);
}
