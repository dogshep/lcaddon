import { playerOf, type Raid, type SaveEntry, type Signup } from '../types.ts';
import { savedRaid, saveState } from '../week.ts';
import { buffsShort, healerSpots, heldSpots, mixesClasses, onlyHeals } from './notes.ts';
import { compareScores } from './score.ts';
import { byTurn, canRaid, raidsNeeded, sameTurn, statusRank } from './split.ts';

/** One separate night of a kind of raid. Every raid in it is of that kind. */
export interface WeekNight {
  id: string;
  startTime: string;
  raids: Raid[];
  /** Everyone who signed up and isn't sitting out. */
  people: Signup[];
  /** Characters whose run is this night, by its saved rosters or because they started it earlier. */
  taken: Signup[];
  /** Its rosters are saved, so only its open spots are left to give. */
  settled: boolean;
  /** It already started, so nobody can be kept for it. */
  over: boolean;
}

export interface TonightInput extends Omit<WeekNight, 'taken' | 'settled' | 'over'> {
  /** People an officer pinned. They stay, whatever else they signed up for. */
  pinned: Set<string>;
  /** This week's finished raids, as they count for this night. */
  saves: SaveEntry[];
}

interface Player {
  /** The character they would bring, by night. */
  options: Map<number, Signup>;
  /** They belong to this night, so they are placed before anyone else. */
  tied: boolean;
  tentative: boolean;
}

interface Seat {
  night: number;
  role: 'tank' | 'healer' | null;
  /** Stays empty unless someone of its role takes it. */
  held: boolean;
  /** Someone who can only heal may have it. */
  heals: boolean;
  /** How many spots of its raid are filled before it, which keeps nights even. */
  place: number;
  open: boolean;
}

// Each weight outweighs everything below it that one person's place can change.
const TIED = 1e13;
const ROLE = 1e11;
const TURN = 1e6;
const CLOSED_RAID = 1e4;
const IMPOSSIBLE = 1e15;

const character = (x: Signup) => `${x.id}/${x.className}`;
const firstOf = (p: Player) => [...p.options.values()][0] as Signup;
const firm = (x: Signup) => x.status === 'going' || x.status === 'late';
const rankOf = (p: Player) => Math.min(...[...p.options.values()].map((x) => statusRank[x.status]));

/**
 * Finds the cheapest way to give every row its own column, with the Hungarian method. There must
 * be at least as many columns as rows. Returns the column of each row.
 */
function assign(rows: number, columns: number, cost: (row: number, column: number) => number) {
  const u = new Array<number>(rows + 1).fill(0);
  const v = new Array<number>(columns + 1).fill(0);
  const rowOf = new Array<number>(columns + 1).fill(0);
  const from = new Array<number>(columns + 1).fill(0);
  for (let row = 1; row <= rows; row++) {
    rowOf[0] = row;
    let at = 0;
    const least = new Array<number>(columns + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array<boolean>(columns + 1).fill(false);
    do {
      used[at] = true;
      const r = rowOf[at] as number;
      let step = Number.POSITIVE_INFINITY;
      let next = 0;
      for (let c = 1; c <= columns; c++) {
        if (used[c]) continue;
        const now = cost(r - 1, c - 1) - (u[r] as number) - (v[c] as number);
        if (now < (least[c] as number)) {
          least[c] = now;
          from[c] = at;
        }
        if ((least[c] as number) < step) {
          step = least[c] as number;
          next = c;
        }
      }
      for (let c = 0; c <= columns; c++) {
        if (used[c]) {
          u[rowOf[c] as number] = (u[rowOf[c] as number] as number) + step;
          v[c] = (v[c] as number) - step;
        } else least[c] = (least[c] as number) - step;
      }
      at = next;
    } while (rowOf[at] !== 0);
    while (at !== 0) {
      const before = from[at] as number;
      rowOf[at] = rowOf[before] as number;
      at = before;
    }
  }
  const result = new Array<number>(rows).fill(-1);
  for (let c = 1; c <= columns; c++) if (rowOf[c]) result[(rowOf[c] as number) - 1] = c - 1;
  return result;
}

/** Gives each player at most one spot. Returns the spot of each, or null. */
function seatPlayers(players: Player[], seats: Seat[]): (Seat | null)[] {
  const cost = (row: number, column: number) => {
    const seat = seats[column];
    if (!seat) return 0;
    const player = players[row];
    const person = player?.options.get(seat.night);
    if (!player || !person) return IMPOSSIBLE;
    if (onlyHeals(person) && !seat.heals && !player.tied) return IMPOSSIBLE;
    if (seat.held && seat.role !== person.role && !player.tied) return IMPOSSIBLE;
    return (
      seat.place +
      (seat.open ? 0 : CLOSED_RAID) -
      TURN * (players.length - row) -
      (seat.open && seat.role !== null && seat.role === person.role ? ROLE : 0) -
      (player.tied ? TIED : 0)
    );
  };
  // Everyone also gets a column that stands for having no spot.
  return assign(players.length, seats.length + players.length, cost).map((c) => seats[c] ?? null);
}

function seatsOf(nights: WeekNight[], opened: number[]): Seat[] {
  return nights.flatMap((night, n) => {
    if (night.over) return [];
    const seats = night.raids.flatMap((raid, r) =>
      Array.from({ length: raid.size }, (_, place): Seat => {
        const { tanks, healers } = raid.targets;
        const role = place < tanks.min ? 'tank' : place < tanks.min + healers.min ? 'healer' : null;
        const heals = place >= tanks.min && place < tanks.min + healerSpots(raid);
        const first = role === 'tank' ? place : place - tanks.min;
        const held = role !== null && first < heldSpots(raid, role);
        const open = !night.settled && r < (opened[n] ?? 0);
        return { night: n, role, held, heals, place, open };
      }),
    );
    for (const x of new Map(night.taken.map((t) => [character(t), t])).values()) {
      const own = seats.findIndex((seat) =>
        onlyHeals(x) ? seat.heals : x.role === 'tank' ? seat.role === 'tank' : !seat.role,
      );
      seats.splice(Math.max(0, own), 1);
    }
    return seats;
  });
}

/** Every way to open this many raids over the nights. Ways that open early nights come first. */
function waysToOpen(most: number[], count: number): number[][] {
  const [first, ...rest] = most;
  if (first === undefined) return count === 0 ? [[]] : [];
  const ways: number[][] = [];
  for (let n = Math.min(first, count); n >= 0; n--) {
    for (const way of waysToOpen(rest, count - n)) ways.push([n, ...way]);
  }
  return ways;
}

/** How many tanks and healers are a second of their class on a night, over what its raids can part. */
function alike(players: Player[], plan: (Seat | null)[], nights: WeekNight[]): number {
  const seen = new Map<string, number>();
  let over = 0;
  plan.forEach((seat, i) => {
    const night = seat && nights[seat.night];
    const person = seat && players[i]?.options.get(seat.night);
    if (!night || !person?.className || !night.raids.every(mixesClasses)) return;
    if (person.role !== 'tank' && person.role !== 'healer') return;
    const key = `${seat.night}/${person.role}/${person.className}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
    if ((seen.get(key) ?? 0) > night.raids.length) over += 1;
  });
  return over;
}

/** How many of the buffs each night's raids want are missing from the people on it. */
function unbuffed(players: Player[], plan: (Seat | null)[], nights: WeekNight[]): number {
  const here: Signup[][] = nights.map((night) => [...night.taken]);
  plan.forEach((seat, i) => {
    const person = seat && players[i]?.options.get(seat.night);
    if (seat && person) here[seat.night]?.push(person);
  });
  return nights.reduce((sum, night, n) => {
    const people = here[n] ?? [];
    const size = night.raids[0]?.size ?? 0;
    if (night.over || people.length === 0) return sum;
    // Only the raids these people would make, not every one the night has room for.
    return sum + buffsShort(night.raids.slice(0, Math.ceil(people.length / size)), people);
  }, 0);
}

const jobOf = (x: Signup) => (x.role === 'tank' || x.role === 'healer' ? x.role : 'damage');

/**
 * Trades people between nights, or for one without a spot, where that mixes tank and healer
 * classes better or covers more buffs. Only people with the same claim to a spot trade, so nobody
 * is put behind.
 */
function trade(players: Player[], plan: (Seat | null)[], nights: WeekNight[]) {
  const result = [...plan];
  const may = (i: number, j: number) => {
    const a = players[i] as Player;
    const b = players[j] as Player;
    const from = result[i];
    const to = result[j];
    if (!from || a.tied || b.tied || from.night === to?.night) return false;
    const mine = a.options.get(from.night);
    const theirs = b.options.get(from.night);
    if (!mine || !theirs || jobOf(mine) !== jobOf(theirs)) return false;
    if (onlyHeals(mine) !== onlyHeals(theirs) || rankOf(a) !== rankOf(b)) return false;
    if (mine.missed !== theirs.missed) return false;
    if (!to) return sameTurn(mine, theirs) && a.options.size === b.options.size;
    const back = a.options.get(to.night);
    const theirOwn = b.options.get(to.night);
    return !!back && !!theirOwn && jobOf(back) === jobOf(mine) && jobOf(theirOwn) === jobOf(mine);
  };
  const lacking = () => [alike(players, result, nights), unbuffed(players, result, nights)];
  let least = lacking();
  for (let better = true; better; ) {
    better = false;
    for (let i = 0; i < players.length; i++) {
      for (let j = 0; j < players.length; j++) {
        if (i === j || !may(i, j)) continue;
        const a = result[i] ?? null;
        const b = result[j] ?? null;
        result[i] = b;
        result[j] = a;
        const now = lacking();
        if (compareScores(now, least) < 0) {
          least = now;
          better = true;
        } else {
          result[i] = a;
          result[j] = b;
        }
      }
    }
  }
  return result;
}

/** Decides which night each player goes to. */
function planNights(players: Player[], nights: WeekNight[]): (Seat | null)[] {
  const most = nights.map((n) => (n.settled || n.over ? 0 : n.raids.length));
  const count = raidsNeeded(
    players.flatMap((p) => (p.tentative ? [] : [firstOf(p)])),
    nights.flatMap((n, i) => (most[i] ? n.raids : [])),
  );
  let opened: number[] = [];
  let plan: (Seat | null)[] = [];
  let reached = -1;
  for (const way of waysToOpen(most, count)) {
    const trial = seatPlayers(players, seatsOf(nights, way));
    const inside = trial.filter((s) => s?.open).length;
    if (inside <= reached) continue;
    [opened, plan, reached] = [way, trial, inside];
  }
  // Someone with a choice of nights who doesn't fit in those raids is worth another raid. People
  // who can only come on a night without one get a spot there anyway.
  for (;;) {
    const extra = plan.find(
      (seat, i) =>
        seat &&
        !seat.open &&
        !nights[seat.night]?.settled &&
        (players[i]?.options.size ?? 0) > 1 &&
        (opened[seat.night] ?? 0) < (most[seat.night] ?? 0),
    );
    if (!extra) return plan;
    opened = opened.map((n, i) => (i === extra.night ? n + 1 : n));
    plan = seatPlayers(players, seatsOf(nights, opened));
  }
}

/**
 * Who should leave tonight's spots to others, because they are better kept for another night this
 * week or because people who need the spot more fill the raid. A character gets one run a week.
 */
export function keptOutTonight(tonight: TonightInput, others: WeekNight[]): Signup[] {
  const { pinned, saves, raids } = tonight;
  const raid = raids[0];
  if (!raid || others.length === 0) return [];
  const startedHere = (x: Signup) => raids.some((r) => saveState(saves, x, r) === 'here');
  const started = (x: Signup) => savedRaid(saves, x, raid) !== null;
  const tied = (x: Signup) => pinned.has(x.id) || (startedHere(x) && firm(x));

  const here = tonight.people.filter((x) => canRaid(x) && (!started(x) || startedHere(x)));
  const pins = new Set(here.filter((x) => pinned.has(x.id)).map(character));
  const thisNight: WeekNight = { ...tonight, people: here, taken: [], settled: false, over: false };
  // The same order whichever night is split, so that the nights agree on who goes where.
  const nights = [
    thisNight,
    ...others.map((n) => ({ ...n, taken: n.taken.filter((x) => !pins.has(character(x))) })),
  ].sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id));
  const now = nights.indexOf(thisNight);
  const taken = new Set(nights.flatMap((n) => n.taken.map(character)));
  const hasRun = new Set([
    ...nights.flatMap((n) => n.taken.map(playerOf)),
    ...nights.flatMap((n) => n.people.filter((x) => started(x) && !startedHere(x)).map(playerOf)),
  ]);

  // Everyone's first run comes before anyone's second, so each player starts with one character.
  const found = new Map<string, Player>();
  nights.forEach((night, n) => {
    for (const x of night.people.filter(canRaid).sort(byTurn)) {
      const isTied = n === now && tied(x);
      if (!isTied && (hasRun.has(playerOf(x)) || taken.has(character(x)) || started(x))) continue;
      const player = found.get(playerOf(x)) ?? { options: new Map(), tied: false, tentative: true };
      found.set(playerOf(x), player);
      if (isTied && !player.tied) {
        player.tied = true;
        player.options.set(now, x);
      } else if (!player.options.has(n)) player.options.set(n, x);
      if (firm(x)) player.tentative = false;
    }
  });
  const players = [...found.values()];
  for (const p of players) {
    for (const [n, x] of p.options) {
      // Maybe on one night is no reason to give up a sure spot on another.
      if (p.tied ? n !== now : !p.tentative && !firm(x)) p.options.delete(n);
    }
  }
  players.sort(
    (a, b) =>
      Number(b.tied) - Number(a.tied) ||
      Number(firstOf(a).alt ?? false) - Number(firstOf(b).alt ?? false) ||
      rankOf(a) - rankOf(b) ||
      Number(firstOf(b).missed ?? false) - Number(firstOf(a).missed ?? false) ||
      a.options.size - b.options.size ||
      byTurn(firstOf(a), firstOf(b)),
  );

  const plan = trade(players, planNights(players, nights), nights);
  const playing = new Set<string>();
  const usedElsewhere = new Set(taken);
  const goesSomewhere = new Set(hasRun);
  let left = raids.reduce((sum, r) => sum + r.size, 0);
  let healing = raids.reduce((sum, r) => sum + healerSpots(r), 0);
  const needed = {
    tank: raids.reduce((sum, r) => sum + heldSpots(r, 'tank'), 0),
    healer: raids.reduce((sum, r) => sum + heldSpots(r, 'healer'), 0),
  };
  const take = (x: Signup) => {
    left -= 1;
    if (x.role === 'tank' || x.role === 'healer') needed[x.role] -= 1;
  };
  // Whether the spots still held for tanks and healers would all stay free.
  const fits = (x: Signup) =>
    left - 1 >=
    Math.max(0, needed.tank - Number(x.role === 'tank')) +
      Math.max(0, needed.healer - Number(x.role === 'healer'));
  plan.forEach((seat, i) => {
    const player = players[i];
    const person = seat && player?.options.get(seat.night);
    if (!person) return;
    goesSomewhere.add(playerOf(person));
    if (seat.night === now) {
      playing.add(playerOf(person));
      take(person);
      if (onlyHeals(person)) healing -= 1;
    } else usedElsewhere.add(character(person));
  });
  // Spots nobody needs go to second characters. Another character of someone who plays tonight is
  // up to the split, which knows whether the raids are at the same time.
  const spare = here
    .filter((x) => !playing.has(playerOf(x)))
    .sort(
      (a, b) =>
        Number(goesSomewhere.has(playerOf(a))) - Number(goesSomewhere.has(playerOf(b))) ||
        byTurn(a, b),
    );
  return spare.filter((x) => {
    if (usedElsewhere.has(character(x)) || !fits(x) || playing.has(playerOf(x))) return true;
    if (onlyHeals(x) && healing-- <= 0) return true;
    playing.add(playerOf(x));
    take(x);
    return false;
  });
}
