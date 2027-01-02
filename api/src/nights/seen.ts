import { type CharacterNames, type Sheet, type Signup, seenCharacters } from '@raid/shared';
import type { Services } from '../services.ts';
import {
  currentSignups,
  type LootRecord,
  type RostersRecord,
  type SignupsRecord,
} from './records.ts';

/** What earlier loot and reserves say these people play. */
export async function seenFor(s: Services, people: Signup[]): Promise<CharacterNames> {
  const [loot, signups, rosters, sheets] = await Promise.all([
    s.store.list<LootRecord>('loot'),
    s.store.list<SignupsRecord>('signups'),
    s.store.list<RostersRecord>('rosters'),
    s.store.list<Sheet>('sheet'),
  ]);
  const signedUp = new Map(signups.map((x) => [x.id, currentSignups(x.value)]));
  const known = new Map(rosters.map((x) => [x.id, x.value.known ?? []]));
  const awards = loot.flatMap(({ id: night, value }) => {
    const there = [...(known.get(night) ?? []), ...(signedUp.get(night) ?? [])];
    const classOf = new Map(there.map((p) => [p.id, p.className]));
    return value.awards.flatMap(({ personId, character, source }) =>
      // What an officer enters by hand may be a nickname.
      personId && source !== 'hand'
        ? [{ id: personId, character, className: classOf.get(personId) ?? null }]
        : [],
    );
  });
  const reserves = [
    ...sheets.map((x) => x.value),
    ...rosters.flatMap((x) => x.value.finalSheets ?? []),
  ].flatMap((sheet) =>
    sheet.reserves.flatMap(({ playerId, character, className }) =>
      playerId ? [{ id: playerId, character, className }] : [],
    ),
  );
  return seenCharacters(people, [...awards, ...reserves]);
}
