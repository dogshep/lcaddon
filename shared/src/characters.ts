import type { Person, Signup } from './types.ts';

/** In-game names officers entered: signup id to full name. */
export type CharacterNames = Record<string, string>;

/** Characters that separate fields or that the game treats as special. */
export const UNSAFE_IN_NAMES = /[;|\r\n]/;

export const tidyName = (name: string) => name.trim().replace(/\s+/g, ' ');

/**
 * The full name an invite needs, or null when nobody has told us. In WoW Forever everyone has a
 * first and a last name, so a single word from softres.it is not enough. An officer's word is.
 */
export function inGameName(person: Person, saved: CharacterNames): string | null {
  const own = saved[person.id];
  if (own) return own;
  const reserved = tidyName(person.character ?? '');
  return reserved.includes(' ') ? reserved : null;
}

/** A character someone was seen playing, in recorded loot or on a reserve sheet. */
export interface SeenCharacter {
  id: string;
  character: string;
  /** Null when nothing says what they played. */
  className: string | null;
}

/**
 * The full name of each person's character, worked out from earlier raids. Only for links, never
 * for invites: a name on another class is an alt, and with two names left nobody can say which.
 */
export function seenCharacters(people: Signup[], seen: SeenCharacter[]): CharacterNames {
  return Object.fromEntries(
    people.flatMap(({ id, className }) => {
      const own = seen.filter((x) => x.id === id);
      const alts = new Set(
        own
          .filter((x) => x.className && className && x.className !== className)
          .map((x) => x.character.toLowerCase()),
      );
      const names = new Map(
        own
          .map((x) => tidyName(x.character))
          .filter((name) => name.includes(' ') && !alts.has(name.toLowerCase()))
          .map((name) => [name.toLowerCase(), name]),
      );
      const [name] = names.values();
      return name && names.size === 1 ? [[id, name]] : [];
    }),
  );
}
