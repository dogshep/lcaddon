import type { Person } from './types.ts';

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
