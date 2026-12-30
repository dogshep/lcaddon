import { GAMES, type GameId } from './game-data/games.ts';
import type { Night } from './types.ts';

/** Long enough that a raid stays listed until it is over. */
export const STILL_ON = 6 * 60 * 60 * 1000;

export interface GuildLink {
  name: string;
  url: string;
}

export interface Trophy {
  game: GameId;
  title: string;
  /** A time such as "45:06", or a rank such as "World 43". */
  result: string;
  detail: string | null;
  /** Such as "2024-06". */
  month: string | null;
  url: string | null;
}

export interface TrophiesView {
  trophies: Trophy[];
  version: string | null;
}

/** Everything the home page shows. Anyone on the internet can read it. */
export interface HomeView {
  nights: {
    id: string;
    title: string;
    startTime: string;
    eventId: string | null;
    /** How many are coming, counted as on the raid page, or null if the signups were never read. */
    signedUp: number | null;
    /** Raids that share a softres.it sheet are listed together. */
    sheets: { id: string; raids: string[] }[];
  }[];
  links: GuildLink[];
  trophies: Trophy[];
}

/** Nights that are planned or still going on, soonest first. */
export const upcoming = (nights: Night[], now: Date) =>
  nights
    .filter(
      (n) => n.status !== 'finished' && new Date(n.startTime).getTime() > now.getTime() - STILL_ON,
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

/** Leaves out games without a trophy. */
export const byGame = (trophies: Trophy[]) =>
  GAMES.map((game) => ({
    ...game,
    trophies: trophies.filter((t) => t.game === game.id),
  })).filter((g) => g.trophies.length > 0);
