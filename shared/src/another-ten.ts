import { type Backups, backupChoices } from './backups.ts';
import { easternDate } from './schedule.ts';
import { healerSpots, heldSpots } from './split/notes.ts';
import type { Raid, Role, Signup } from './types.ts';

type Job = 'tank' | 'healer' | 'damage';

/** Someone with no spot, and the characters they signed up for one evening. */
export interface Spare {
  name: string;
  signups: Signup[];
  /** Only tentative that evening. */
  tentative: boolean;
}

/** Whether the people with no spot could fill one more raid on an evening. */
export interface AnotherRaid {
  /** When that evening's first raid starts. */
  start: string;
  /** Who is coming that evening with no spot, by the role they signed up as. */
  tanks: number;
  healers: number;
  damage: number;
  /** Spots that stay empty with only the people who are coming. All zero means yes. */
  short: Record<Job, number>;
  /** People who would have to play another role than they signed up as. */
  switches: { name: string; role: Job }[];
  /** How many tentative people would fill it when those coming can't, or null if they can't. */
  tentative: number | null;
}

export const fits = (a: AnotherRaid) => a.short.tank + a.short.healer + a.short.damage === 0;

const jobOf = (role: Role | null): Job | null =>
  role === null ? null : role === 'tank' || role === 'healer' ? role : 'damage';

/** What someone could do in a seat, and whether that means switching from their signup. */
function can(person: Spare, job: Job, raid: Raid, backups: Backups, switching: boolean) {
  return person.signups.some((signup) => {
    const own = jobOf(signup.role);
    if (own === job) return true;
    // A spare tank can take a damage spot, and a healer only where spare healers are fine.
    if (job === 'damage' && own === 'tank') return true;
    if (job === 'damage' && own === 'healer' && healerSpots(raid) === Number.POSITIVE_INFINITY) {
      return true;
    }
    return (
      switching &&
      backupChoices(signup).some(
        (s) =>
          jobOf(s.role) === job &&
          backups[signup.id]?.some((b) => b.className === s.className && b.spec === s.spec),
      )
    );
  });
}

/** Fills as many seats as it can, keeping everyone already seated somewhere. */
function fill(
  seats: Job[],
  seated: (Spare | undefined)[],
  people: Spare[],
  allowed: (person: Spare, job: Job) => boolean,
) {
  const seatFor = (seat: number, tried: Set<Spare>): boolean => {
    const job = seats[seat] as Job;
    // Someone free is better than moving someone who already has a seat.
    const free = people.find((p) => !seated.includes(p) && allowed(p, job));
    if (free) {
      seated[seat] = free;
      return true;
    }
    for (const person of people) {
      if (tried.has(person) || !allowed(person, job)) continue;
      tried.add(person);
      const from = seated.indexOf(person);
      if (from >= 0 && seatFor(from, tried)) {
        seated[seat] = person;
        return true;
      }
    }
    return false;
  };
  // Tanks and healers come first in the list, so they are the last to be left empty.
  seats.forEach((_, seat) => {
    if (!seated[seat]) seatFor(seat, new Set());
  });
}

function onEvening(start: string, raid: Raid, people: Spare[], backups: Backups): AnotherRaid {
  const tanks = heldSpots(raid, 'tank');
  const healers = heldSpots(raid, 'healer');
  const seats: Job[] = Array.from({ length: raid.size }, (_, i) =>
    i < tanks ? 'tank' : i < tanks + healers ? 'healer' : 'damage',
  );
  const coming = people.filter((p) => !p.tentative);
  const seated: (Spare | undefined)[] = [];
  const asSigned = (p: Spare, job: Job) => can(p, job, raid, backups, false);
  const anyway = (p: Spare, job: Job) => can(p, job, raid, backups, true);
  fill(seats, seated, coming, asSigned);
  fill(seats, seated, coming, anyway);
  const short = { tank: 0, healer: 0, damage: 0 };
  seats.forEach((job, i) => {
    if (!seated[i]) short[job] += 1;
  });
  const switches = seats.flatMap((job, i) => {
    const person = seated[i];
    return person && !asSigned(person, job) ? [{ name: person.name, role: job }] : [];
  });
  let tentative: number | null = null;
  if (seats.some((_, i) => !seated[i])) {
    fill(seats, seated, people, anyway);
    if (seats.every((_, i) => seated[i])) {
      tentative = seated.filter((p) => p?.tentative).length;
    }
  }
  const signedAs = (job: Job) =>
    coming.filter((p) => jobOf(p.signups[0]?.role ?? null) === job).length;
  return {
    start,
    tanks: signedAs('tank'),
    healers: signedAs('healer'),
    damage: signedAs('damage'),
    short,
    switches,
    tentative,
  };
}

/** One answer for each evening. `evenings` holds the raid to copy and who has no spot. */
export function anotherRaids(
  evenings: { start: string; raid: Raid; people: Spare[] }[],
  backups: Backups,
): AnotherRaid[] {
  const byDate = new Map<string, (typeof evenings)[number]>();
  for (const evening of evenings) {
    const date = easternDate(evening.start);
    const seen = byDate.get(date);
    if (!seen) {
      byDate.set(date, { ...evening, people: [...evening.people] });
      continue;
    }
    // Two signups on one evening are the same people's evening.
    for (const person of evening.people) {
      const i = seen.people.findIndex((p) => p.name === person.name);
      const had = seen.people[i];
      if (!had) seen.people.push(person);
      else if (had.tentative && !person.tentative) seen.people[i] = person;
    }
  }
  return [...byDate.values()].map((e) => onEvening(e.start, e.raid, e.people, backups));
}
