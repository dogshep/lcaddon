import type { Person, Reserve, Signup } from './types.ts';

export const characterKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

/** Officer-made matches: signup id to character key. */
export type Matches = Record<string, string>;

export interface MatchResult {
  people: Person[];
  /** Characters on the sheet that belong to nobody who signed up. */
  unmatched: { character: string; className: string; reserves: Reserve[] }[];
}

/** Joins signups to reserves by an officer's saved match, then by Discord user. */
export function matchPeople(signups: Signup[], reserves: Reserve[], saved: Matches): MatchResult {
  const characters = new Map<string, Reserve[]>();
  for (const reserve of reserves) {
    const key = characterKey(reserve.character);
    characters.set(key, [...(characters.get(key) ?? []), reserve]);
  }
  const taken = new Set<string>();
  const chosen = new Map<string, string>();

  for (const signup of signups) {
    const key = saved[signup.id];
    if (key && characters.has(key) && !taken.has(key)) {
      chosen.set(signup.id, key);
      taken.add(key);
    }
  }
  for (const signup of signups) {
    if (chosen.has(signup.id)) continue;
    const own = [...characters].filter(
      ([key, list]) => !taken.has(key) && list[0]?.playerId === signup.id,
    );
    // Someone may reserve on a main and an alt, so prefer the class they signed up with.
    const sameClass = own.filter(([, list]) => list[0]?.className === signup.className);
    const pick = own.length === 1 ? own[0] : sameClass.length === 1 ? sameClass[0] : undefined;
    if (pick) {
      chosen.set(signup.id, pick[0]);
      taken.add(pick[0]);
    }
  }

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
