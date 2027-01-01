import { joinByName, type NightRecord } from './attendance.ts';
import type { CharacterNames } from './characters.ts';
import { characterKey, type Matches } from './matching.ts';
import type { Reserve, Signup } from './types.ts';
import { playerOf } from './types.ts';

/**
 * Officers' picks, by person: a server member's one-way code, or null for "Not in our Discord".
 */
export type DiscordPicks = Record<string, string | null>;

/** A member of the Discord server, known only by a one-way code. */
export interface ServerMember {
  code: string;
  /** As the server shows them. */
  name: string;
  /** Their other Discord names, for suggesting a match. */
  also: string[];
}

/**
 * `exact` is known from the Discord account they signed up or reserved with, and `left` is an
 * account or a pick that is not in the server now. `unknown` means the member list could not be read.
 */
export type DiscordState = 'unset' | 'exact' | 'set' | 'outside' | 'left' | 'unknown';

export interface DiscordNameRow {
  id: string;
  name: string;
  character: string | null;
  state: DiscordState;
  /** The member's code and name, for `exact` and `set`. */
  member: { code: string; name: string } | null;
  /** A member whose name looks like theirs, for `unset`. */
  likely: { code: string; name: string } | null;
  /** They came with a Discord account, so a pick overrides what is normally right. */
  automatic: boolean;
}

export interface DiscordNamesView {
  /** Unset people first, then by name. */
  people: DiscordNameRow[];
  members: { code: string; name: string; taken: boolean }[];
  /** Why the member list could not be read. */
  error: string | null;
}

/** Ids of people added by hand start with an m, which no code of a Discord account can. */
export const addedByHand = (id: string) => id.startsWith('m');

const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const firstWord = (name: string) => plain(name.trim().split(/[\s/|([\]_.-]+/)[0] ?? '');

/** The one member who looks like them, if there is only one. A full name beats a first name. */
function likelyMember(names: string[], members: ServerMember[]): ServerMember | null {
  for (const part of [plain, firstWord]) {
    const wanted = new Set(names.map(part).filter((x) => x.length > 1));
    const found = members.filter((m) => [m.name, ...m.also].some((x) => wanted.has(part(x))));
    if (found.length > 0) return found.length === 1 ? (found[0] ?? null) : null;
  }
  return null;
}

/** Everyone on any night, once. `members` is null when the server could not be asked. */
export function discordNames(
  records: NightRecord[],
  reserves: Reserve[],
  characters: CharacterNames,
  matches: Matches,
  picks: DiscordPicks,
  members: ServerMember[] | null,
): Pick<DiscordNamesView, 'people' | 'members'> {
  const newest = [...records].sort((a, b) => b.night.startTime.localeCompare(a.night.startTime));
  const joined = joinByName(newest, characters, picks);
  const people = new Map<string, Signup>();
  const idsOf = new Map<string, Set<string>>();
  for (const p of newest.flatMap((r) => [
    ...r.signups,
    ...r.known,
    ...r.filledIn,
    ...r.lockedSignups,
  ])) {
    const own = playerOf(p);
    const row = joined.get(own) ?? own;
    idsOf.set(row, (idsOf.get(row) ?? new Set()).add(own));
    // An alt's name stands in only until their main turns up.
    const kept = people.get(row);
    if (!kept || (kept.altOf && !p.altOf)) people.set(row, p);
  }

  const byCode = new Map(members?.map((m) => [m.code, m]));
  const characterOf = (ids: Set<string>) => {
    for (const id of ids) {
      if (characters[id]) return characters[id];
    }
    const own = new Map<string, string>();
    for (const r of reserves) {
      const key = characterKey(r.character);
      if ([...ids].some((id) => r.playerId === id || matches[id] === key))
        own.set(key, r.character);
    }
    return [...own.values()].join(', ') || null;
  };

  const rows = [...people].map(([id, person]): DiscordNameRow => {
    const ids = idsOf.get(id) ?? new Set([id]);
    const base = {
      id,
      name: person.name,
      character: characterOf(ids),
      member: null,
      likely: null,
      automatic: !addedByHand(id),
    };
    const shown = (m: ServerMember) => ({ code: m.code, name: m.name });
    const own = byCode.get(id);
    const pick = picks[id];
    if (own && pick === undefined) return { ...base, state: 'exact', member: shown(own) };
    if (pick === null) return { ...base, state: 'outside' };
    if (!members) return { ...base, state: 'unknown' };
    const picked = pick ? byCode.get(pick) : undefined;
    if (picked) return { ...base, state: 'set', member: shown(picked) };
    // A picked member who has since left shows the same as an account that did.
    if (pick || base.automatic) return { ...base, state: 'left' };
    return { ...base, state: 'unset' };
  });

  const taken = new Set(rows.flatMap((r) => (r.member ? [r.member.code] : [])));
  const free = (members ?? []).filter((m) => !taken.has(m.code));
  for (const row of rows) {
    if (row.state !== 'unset') continue;
    const likely = likelyMember([row.name, ...(row.character ? [row.character] : [])], free);
    if (likely) row.likely = { code: likely.code, name: likely.name };
  }
  return {
    people: rows.sort(
      (a, b) =>
        Number(b.state === 'unset') - Number(a.state === 'unset') || a.name.localeCompare(b.name),
    ),
    members: (members ?? [])
      .map((m) => ({ code: m.code, name: m.name, taken: taken.has(m.code) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
