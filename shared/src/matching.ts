import type { Person, Reserve, Sheet, Signup } from './types.ts';

export const characterKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

/** Officer-made matches: signup id to character key. */
export type Matches = Record<string, string>;

export interface MatchResult {
  people: Person[];
  /** Characters on the sheet that belong to nobody who signed up. */
  unmatched: { character: string; className: string; reserves: Reserve[] }[];
}

/**
 * Joins signups to reserves by an officer's saved match and by Discord user. A saved match lasts
 * from sheet to sheet, so it may be wrong or old. It never takes a character that another Discord
 * user reserved when the sheet itself shows whose that is.
 */
export function matchPeople(signups: Signup[], reserves: Reserve[], saved: Matches): MatchResult {
  const characters = new Map<string, Reserve[]>();
  for (const reserve of reserves) {
    const key = characterKey(reserve.character);
    characters.set(key, [...(characters.get(key) ?? []), reserve]);
  }
  const taken = new Set<string>();
  const chosen = new Map<string, string>();

  const choose = (pick: (signup: Signup) => string | undefined) => {
    for (const signup of signups) {
      if (chosen.has(signup.id)) continue;
      const key = pick(signup);
      if (!key || !characters.has(key) || taken.has(key)) continue;
      chosen.set(signup.id, key);
      taken.add(key);
    }
  };
  const bySaved = (signup: Signup) => saved[signup.id];
  const byDiscord = (signup: Signup) => {
    const own = [...characters].filter(
      ([key, list]) => !taken.has(key) && list[0]?.playerId === signup.id,
    );
    // Someone may reserve on a main and an alt, so prefer the class they signed up with.
    const sameClass = own.filter(([, list]) => list[0]?.className === signup.className);
    return (own.length === 1 ? own[0] : sameClass.length === 1 ? sameClass[0] : undefined)?.[0];
  };

  choose((signup) => {
    const key = bySaved(signup);
    const owner = characters.get(key ?? '')?.[0]?.playerId;
    return !owner || owner === signup.id ? key : undefined;
  });
  choose(byDiscord);
  // Someone may reserve for a friend, so an officer can still hand over a character left over.
  choose(bySaved);
  // That can leave someone with two characters only one to pick from.
  choose(byDiscord);

  const people = signups.map((signup): Person => {
    const own = characters.get(chosen.get(signup.id) ?? '') ?? [];
    return { ...signup, character: own[0]?.character ?? null, reserves: own };
  });
  const unmatched = [...characters]
    .filter(([key]) => !taken.has(key))
    .map(([, list]) => ({
      character: list[0]?.character ?? '',
      className: list[0]?.className ?? '',
      reserves: list,
    }));
  return { people, unmatched };
}

/**
 * Shows people added by hand under the character an officer matched them to, since the typed name
 * was only a placeholder. Worked out each time, so undoing the match brings the typed name back.
 */
export function withMatchedNames<T extends Signup>(
  people: T[],
  sheets: Sheet[],
  saved: Matches,
): T[] {
  if (!people.some((p) => p.manual && saved[p.id])) return people;
  const names = new Map<string, string>();
  for (const { reserves } of sheets) {
    for (const { id, character } of matchPeople(people, reserves, saved).people) {
      if (character && characterKey(character) === saved[id] && !names.has(id)) {
        names.set(id, character);
      }
    }
  }
  return people.map((p) => {
    const name = names.get(p.id);
    return p.manual && name && name !== p.name ? { ...p, name, addedAs: p.name } : p;
  });
}
