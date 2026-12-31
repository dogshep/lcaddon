import type { KnownPerson } from '../attendance.ts';
import { characterKey, matchPeople } from '../matching.ts';
import type { Raid } from '../types.ts';
import type { NightView } from '../view.ts';
import { isAddonLoot, readAddonLoot } from './addon.ts';
import { type BossKill, LootTextError } from './gargul.ts';
import { characterLookup } from './loot.ts';

const HALF_DAY_MS = 43_200_000;

/** The boss kills in what Copy loot wrote, and which raid of this night they are from. */
export function readKills(
  text: string,
  night: NightView['night'],
): { raid: Raid; kills: BossKill[] } {
  if (!isAddonLoot(text.trim())) {
    throw new LootTextError(
      'This text is not from the guild’s addon. In the game, type /lc loot copy, copy all of the text and paste it here',
    );
  }
  const read = readAddonLoot(text.trim());
  const raid = night.raids[(read.from?.raid ?? 0) - 1];
  if (read.from?.nightId !== night.id || !raid) {
    throw new LootTextError(
      'This text is from another raid night. Open that night, or tick the names by hand',
    );
  }
  // An old night can still be pasted in the game while somebody raids on another day.
  const start = Date.parse(raid.startTime);
  const kills = (read.kills ?? []).filter((k) => Math.abs(Date.parse(k.at) - start) < HALF_DAY_MS);
  if (kills.length === 0) {
    throw new LootTextError(
      `The addon noted no boss kill for ${raid.name} on this night. Tick the names by hand`,
    );
  }
  return { raid, kills };
}

export interface SeenAtKills {
  /** Signup ids of everyone who was there for at least one kill. */
  came: string[];
  /** On the roster, and not seen. */
  missed: string[];
  /** On the roster, but one of `strangers` may be them, because nobody told us their in-game name. */
  unsure: string[];
  /** Characters that belong to nobody we know. */
  strangers: string[];
}

/** Finds out who the characters at these kills are. */
export function whoWasSeen(
  kills: BossKill[],
  raidId: string,
  view: Pick<
    NightView,
    'night' | 'signups' | 'gone' | 'filledIn' | 'rosters' | 'sheets' | 'matches' | 'characters'
  >,
  known: KnownPerson[],
): SeenAtKills {
  const names = new Map(kills.flatMap((k) => k.names).map((n) => [characterKey(n), n]));
  const tonight = [...view.signups, ...view.gone, ...(view.filledIn ?? [])];
  const here = characterLookup({
    view: { ...view, loot: null, gone: [...view.gone, ...(view.filledIn ?? [])] },
    others: [],
    names: view.characters,
    past: [],
    picks: {},
  });
  const earlier = (key: string) => {
    const same = known.filter((p) => characterKey(p.character ?? p.name) === key);
    return same.length === 1 ? same[0]?.id : undefined;
  };

  const found = new Map<string, string>();
  for (const key of names.keys()) {
    const id = here(key) ?? earlier(key);
    if (id) found.set(key, id);
  }

  // Many sign up with only their first name. It counts when one person on each side has it.
  const came = new Set(found.values());
  const reserved = view.sheets.flatMap(
    (s) => matchPeople(tonight, s.reserves, view.matches).people,
  );
  const namesOf = (id: string) =>
    [view.characters[id], ...reserved.filter((p) => p.id === id).map((p) => p.character)]
      .filter((n) => n != null)
      .map(characterKey);
  const isKnown = (id: string) => namesOf(id).some((n) => n.includes(' '));
  const firstName = (key: string) => key.split(' ')[0] ?? key;
  const waiting = tonight.filter((p) => !came.has(p.id) && !isKnown(p.id));
  const left = [...names.keys()].filter((key) => !found.has(key));
  for (const key of left) {
    const first = firstName(key);
    const people = new Set(
      waiting
        .filter((p) => [characterKey(p.name), ...namesOf(p.id)].includes(first))
        .map((p) => p.id),
    );
    const [id] = people;
    if (id && people.size === 1 && left.filter((k) => firstName(k) === first).length === 1) {
      found.set(key, id);
      came.add(id);
    }
  }

  const strangers = [...names].flatMap(([key, name]) => (found.has(key) ? [] : [name]));
  const absent = (view.rosters.slots[raidId] ?? []).flatMap((s) =>
    s && !came.has(s.id) ? [s.id] : [],
  );
  const unsure = strangers.length > 0 ? absent.filter((id) => !isKnown(id)) : [];
  return {
    came: [...came],
    missed: absent.filter((id) => !unsure.includes(id)),
    unsure,
    strangers,
  };
}
