import {
  type CharacterNames,
  type MissingView,
  missingRegulars,
  type Night,
  type NightView,
  type Sheet,
  type Unlisted,
} from '@raid/shared';
import { z } from 'zod';
import { playerId } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { readEvent } from '../imports/raid-helper.ts';
import { readSheet } from '../imports/softres.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check, DiscordId } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { nightRecords } from './attendance.ts';
import { namesOf } from './people.ts';
import { getNight, type SignupsRecord, sheetIds } from './records.ts';

/** `nights` is every night. The result is only for officers. */
export async function missingFrom(
  s: Services,
  view: Pick<NightView, 'night' | 'signups' | 'rosters' | 'sheets'>,
  nights: Night[],
  characters: CharacterNames,
): Promise<MissingView | null> {
  if (view.night.status === 'finished') return null;
  const [finished, unlisted] = await Promise.all([
    nightRecords(
      s,
      nights.filter((n) => n.status === 'finished'),
    ),
    s.store.get<Unlisted>('unlisted', 'guild'),
  ]);
  const { night, signups, rosters, sheets } = view;
  return missingRegulars(
    { night, signups, rosters, sheets, known: [], filledIn: [], lockedSignups: [] },
    finished,
    characters,
    unlisted?.value ?? {},
  );
}

/** Takes someone off the list, or puts them back. They return by raiding regularly again. */
export async function saveUnlisted(s: Job, id: string, body: unknown) {
  const { person, listed } = check(
    z.object({ person: z.string().min(1).max(64), listed: z.boolean() }),
    body,
  );
  const { value: night } = await getNight(s, id);
  const name = (await namesOf(s))(person);
  await update<Unlisted>(s.store, 'unlisted', 'guild', {}, (saved) => {
    const { [person]: _was, ...others } = saved;
    return listed ? others : { ...others, [person]: night.startTime };
  });
  s.did(
    listed
      ? `listed ${name} again when their signup is missing`
      : `stopped listing ${name} when their signup is missing`,
    night,
  );
}

/** One officer's click must not turn into many reads of another site. */
const MOST_READS = 12;

/**
 * Discord user IDs of these people, for tagging them. The planner never saves an ID, so this reads
 * the signups and sheets they were last on again. Whoever it can't find is left out.
 */
export async function tagsFor(
  s: Services,
  id: string,
  query: Record<string, string>,
): Promise<{ tags: Record<string, string> }> {
  const people = check(z.array(z.string().min(1).max(64)).max(100), query.people?.split(',') ?? []);
  const { value: tonight } = await getNight(s, id);
  const [{ salt }, nights, signups, sheets] = await Promise.all([
    settingsOf(s),
    s.store.list<Night>('night'),
    s.store.list<SignupsRecord>('signups'),
    s.store.list<Sheet>('sheet'),
  ]);
  const wanted = new Set(people);
  const tags: Record<string, string> = {};
  const toId = (discordId: string) => {
    const person = playerId(salt, discordId);
    if (wanted.has(person) && DiscordId.safeParse(discordId).success) {
      tags[person] = discordId;
      wanted.delete(person);
    }
    return person;
  };
  const onEvent = new Map(signups.map((x) => [x.id, x.value.imported.map((p) => p.id)]));
  const onSheet = new Map(sheets.map((x) => [x.id, x.value.reserves.map((r) => r.playerId)]));
  const sites = {
    event: { down: false, read: (eventId: string) => readEvent(s.get, eventId, toId) },
    sheet: { down: false, read: (sheetId: string) => readSheet(s.get, sheetId, toId) },
  };
  const tried = new Set<string>();
  const read = async (kind: keyof typeof sites, key: string, on: (string | null)[] = []) => {
    const site = sites[kind];
    const useful = on.some((x) => x !== null && wanted.has(x));
    if (!useful || site.down || tried.has(key) || tried.size >= MOST_READS) return;
    tried.add(key);
    try {
      await site.read(key);
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      // An old signup can be gone. Any other problem would only repeat.
      if (error.status !== 404) site.down = true;
    }
  };
  const newestFirst = nights
    .map((n) => n.value)
    .filter((n) => n.id !== id)
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
  for (const night of [tonight, ...newestFirst]) {
    if (night.eventId) await read('event', night.eventId, onEvent.get(night.id));
    for (const sheet of sheetIds(night)) await read('sheet', sheet, onSheet.get(sheet));
  }
  return { tags };
}
