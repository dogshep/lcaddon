import type { CharacterNames } from './characters.ts';
import type { DiscordPicks } from './discord-names.ts';
import { characterKey } from './matching.ts';
import type { ClassName, Night, Raid, Rosters, Sheet, Signup } from './types.ts';
import { playerOf } from './types.ts';

export type Attended = 'raided' | 'benched' | 'absent' | 'excused';

/** Who an officer excused from one night, by person. Only officers may ever receive it. */
export type Excuses = Record<string, { reason?: string }>;

export interface NightResult {
  result: Attended;
  /** The reason in plain words. */
  why: string;
  /** For an excused night, whose excuse it is, so an officer can take it back. */
  excuse?: string;
}

/** One finished night, as it was saved. */
export interface NightRecord {
  night: Night;
  signups: Signup[];
  rosters: Rosters;
  /** People on the rosters, as they were when those were saved. */
  known: Signup[];
  /** People who raided without being on that raid's roster. */
  filledIn: Signup[];
  /** Everyone's signup when the rosters were locked. */
  lockedSignups: Signup[];
  sheets: Sheet[];
  excuses?: Excuses;
}

export interface AttendancePlayer {
  id: string;
  name: string;
  className: ClassName | null;
  /** By night. A night that says nothing about them is left out. */
  nights: Record<string, NightResult>;
}

interface AttendanceNight {
  id: string;
  title: string;
  startTime: string;
}

/** A finished night, and the kinds of raid it counts. */
interface CountedNight extends AttendanceNight {
  raidTypes: string[];
  /** Whether missing it counts against anyone. Only 20-player raids do. */
  counts: boolean;
}

export interface AttendanceView {
  /** Finished nights, newest first. */
  nights: CountedNight[];
  players: AttendancePlayer[];
  /** Nights that started and are not finished, so they are not counted. */
  unfinished: AttendanceNight[];
  /** The kinds of raid to choose from. */
  raidTypes: string[];
}

/** Someone from an earlier night, who can be picked as a fill-in. */
export interface KnownPerson extends Pick<Signup, 'id' | 'name' | 'className' | 'spec'> {
  /** Their name in the game, if an officer or their loot told us. */
  character?: string;
}

const everyoneOn = (r: NightRecord) => [
  ...r.signups,
  ...r.known,
  ...r.filledIn,
  ...r.lockedSignups,
];

/**
 * Whose row someone added by hand belongs on. An officer's pick of their Discord member decides.
 * Without one, only their full in-game name can tell, and with any doubt they keep their own row.
 */
export function joinByName(
  records: NightRecord[],
  characters: CharacterNames,
  picks: DiscordPicks = {},
): Map<string, string> {
  const byHand = new Map<string, Set<string>>();
  const signedUp = new Set<string>();
  for (const p of records.flatMap(everyoneOn)) {
    if (!p.manual) signedUp.add(p.id);
    else if (!p.altOf) {
      byHand.set(p.id, (byHand.get(p.id) ?? new Set()).add(characterKey(p.name)));
    }
  }
  const names = new Map<string, Set<string>>();
  for (const { playerId, character } of records.flatMap((r) =>
    r.sheets.flatMap((s) => s.reserves),
  )) {
    if (playerId) names.set(playerId, (names.get(playerId) ?? new Set()).add(character));
  }
  // Two names can mean a reserve for a friend, so then only an officer's word counts.
  for (const [id, own] of names) {
    signedUp.add(id);
    if (own.size > 1) names.delete(id);
  }
  for (const [id, name] of Object.entries(characters)) {
    if (signedUp.has(id)) names.set(id, new Set([name]));
  }
  const owners = new Map<string, string[]>();
  for (const [id, own] of names) {
    for (const name of own) {
      const key = characterKey(name);
      // A first name alone is not enough to tell people apart.
      if (key.includes(' ')) owners.set(key, [...(owners.get(key) ?? []), id]);
    }
  }
  const joined = new Map<string, string>();
  for (const [id, own] of byHand) {
    if (signedUp.has(id) || picks[id] !== undefined) continue;
    const found = [...own].flatMap((key) => owners.get(key) ?? []);
    const [owner] = found;
    if (!owner || new Set(found).size > 1) continue;
    const together = records.some((r) => {
      const here = new Set(everyoneOn(r).map((p) => p.id));
      return here.has(id) && here.has(owner);
    });
    if (!together) joined.set(id, owner);
  }
  // An officer can say that a signup's account is really another member.
  for (const id of signedUp) {
    const code = picks[id];
    if (code && code !== id && signedUp.has(code)) joined.set(id, code);
  }
  // Two people added by hand can be set to one member who never signed up, so the first stands in.
  const standIn = new Map<string, string>();
  for (const id of byHand.keys()) {
    const code = picks[id];
    if (!code || signedUp.has(id)) continue;
    const owner = signedUp.has(code) ? code : (standIn.get(code) ?? id);
    standIn.set(code, owner);
    if (owner !== id) joined.set(id, owner);
  }
  return joined;
}

const holds = (rosters: Rosters, raid: Raid, ids: Set<string>) =>
  rosters.slots[raid.id]?.some((slot) => slot && ids.has(slot.id)) ?? false;

/** What one night says about one player, whose characters are `ids`. The first rule that fits wins. */
function resultOf(r: NightRecord, raids: Raid[], ids: Set<string>): NightResult | null {
  const { night, rosters } = r;
  for (const raid of raids) {
    const id = night.raided?.[raid.id]?.find((x) => ids.has(x));
    if (!id) continue;
    const alt = everyoneOn(r).some((p) => p.id === id && (p.altOf || p.alt));
    const why = [
      `Raided in ${raid.name}${alt ? ' on an alt' : ''}`,
      holds(rosters, raid, new Set([id])) ? '' : 'filled in',
    ];
    return { result: 'raided', why: why.filter(Boolean).join(', ') };
  }
  const now = r.signups.filter((p) => ids.has(p.id));
  const coming = now.some((p) => p.status !== 'absent');
  if (raids.some((raid) => holds(rosters, raid, ids))) {
    const why = coming ? "On the roster, didn't raid" : 'Cancelled after getting a spot';
    return { result: 'absent', why };
  }
  // They had a spot in a raid of another kind, so they did not miss out on this one.
  if (night.raids.some((raid) => holds(rosters, raid, ids) || raidedIn(night, raid, ids))) {
    return null;
  }
  if (!coming) {
    const promised = r.lockedSignups.some(
      (p) => ids.has(p.id) && (p.status === 'going' || p.status === 'late'),
    );
    if (promised) return { result: 'absent', why: 'Cancelled after the rosters were locked' };
    if (now.length > 0) return { result: 'absent', why: 'Signed up as absent' };
  }
  if (rosters.benched.some((id) => ids.has(id))) {
    return { result: 'benched', why: 'Benched by an officer' };
  }
  // Without a signup here, the planner can't know who wanted to come.
  const wanted = now.some((p) => p.status !== 'absent' && p.status !== 'tentative');
  return night.eventId && wanted ? { result: 'benched', why: 'Signed up, no spot' } : null;
}

/** The night's result, with what only counts on a 20-player night: absences and excuses. */
function resultFor(
  r: NightRecord,
  raids: Raid[],
  row: string,
  ids: Set<string>,
): NightResult | null {
  const result = resultOf(r, raids, ids);
  if (result?.result === 'raided') return result;
  const counted = raids.filter(countsForAttendance);
  if (counted.length === 0) return result?.result === 'absent' ? null : result;
  const excuse = [row, ...ids].find((id) => r.excuses?.[id]);
  if (excuse) {
    const reason = r.excuses?.[excuse]?.reason;
    return { result: 'excused', why: reason ? `Excused: ${reason}` : 'Excused', excuse };
  }
  // Missing any other size of raid is never held against someone.
  return result?.result === 'absent' ? resultOf(r, counted, ids) : result;
}

const raidedIn = (night: Night, raid: Raid, ids: Set<string>) =>
  night.raided?.[raid.id]?.some((id) => ids.has(id)) ?? false;

/** The guild only holds people to its 20-player raids. */
export const countsForAttendance = (raid: { size: number }) => raid.size === 20;

/**
 * How many of the 20-player nights here they turned up for. Sitting out on the bench counts, because
 * they were there. An excused night neither helps nor hurts. Rounded down, so 100 means every one.
 * Null when none of the nights counts.
 */
export function attendancePercent(
  player: AttendancePlayer,
  nights: { id: string; counts: boolean }[],
): number | null {
  const counted = nights.filter((n) => n.counts && player.nights[n.id]?.result !== 'excused');
  if (counted.length === 0) return null;
  const there = counted.filter((n) => {
    const result = player.nights[n.id]?.result;
    return result === 'raided' || result === 'benched';
  });
  return Math.floor((there.length * 100) / counted.length);
}

/** Everyone's attendance on these nights, or only in raids of one kind. */
export function attendance(
  records: NightRecord[],
  characters: CharacterNames,
  typeId: string | null,
  picks: DiscordPicks = {},
): Pick<AttendanceView, 'nights' | 'players'> {
  const newest = [...records].sort((a, b) => b.night.startTime.localeCompare(a.night.startTime));
  const joined = joinByName(newest, characters, picks);
  const rowOf = (p: Signup) => joined.get(playerOf(p)) ?? playerOf(p);
  const players = new Map<string, AttendancePlayer>();
  const nights: CountedNight[] = [];
  /** Players whose name is still an alt's. */
  const nameless = new Set<string>();
  const seen: { r: NightRecord; raids: Raid[]; characterIds: Map<string, Set<string>> }[] = [];
  for (const r of newest) {
    const raids = r.night.raids.filter((raid) => !typeId || raid.typeId === typeId);
    if (raids.length === 0) continue;
    const { id, title, startTime } = r.night;
    const raidTypes = [...new Set(raids.map((raid) => raid.typeId))];
    nights.push({ id, title, startTime, raidTypes, counts: raids.some(countsForAttendance) });
    const characterIds = new Map<string, Set<string>>();
    for (const p of everyoneOn(r)) {
      const row = rowOf(p);
      characterIds.set(row, (characterIds.get(row) ?? new Set()).add(p.id));
      if (!players.has(row) || (nameless.has(row) && !p.altOf)) {
        const { name, className } = p;
        players.set(row, { id: row, name, className, nights: players.get(row)?.nights ?? {} });
        if (p.altOf) nameless.add(row);
        else nameless.delete(row);
      }
    }
    seen.push({ r, raids, characterIds });
  }
  // Only now is everyone known, and someone can be excused from a night they are nowhere on.
  for (const { r, raids, characterIds } of seen) {
    for (const key of Object.keys(r.excuses ?? {})) {
      const row = joined.get(key) ?? key;
      characterIds.set(row, (characterIds.get(row) ?? new Set()).add(key));
    }
    for (const [row, ids] of characterIds) {
      const player = players.get(row);
      const result = resultFor(r, raids, row, ids);
      if (result && player) player.nights[r.night.id] = result;
    }
  }
  return {
    nights,
    players: [...players.values()]
      .filter((p) => Object.keys(p.nights).length > 0)
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
