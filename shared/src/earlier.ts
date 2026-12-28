import { playerOf, type Signup } from './types.ts';

/** The saved rosters of an earlier night, to compare new ones with. */
export interface EarlierRosters {
  id: string;
  title: string;
  startTime: string;
  /** The picture as base64, or null if it could not be drawn. */
  png: string | null;
  /** The same rosters in words. */
  words: string;
  people: Signup[];
}

export interface PeopleCompared {
  /** On an earlier roster, but not coming now. */
  missing: Signup[];
  /** Coming now, but on none of the earlier rosters. */
  added: Signup[];
}

/** Compares players, not characters, so someone who brings another character is neither. */
export function comparePeople(earlier: Signup[], signups: Signup[]): PeopleCompared {
  const coming = signups.filter((p) => p.status !== 'absent');
  const without = (people: Signup[], others: Signup[]) => {
    const seen = new Set(others.map(playerOf));
    return people.filter((p) => {
      const isNew = !seen.has(playerOf(p));
      seen.add(playerOf(p));
      return isNew;
    });
  };
  return { missing: without(earlier, coming), added: without(coming, earlier) };
}
