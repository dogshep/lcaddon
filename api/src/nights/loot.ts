import { randomBytes } from 'node:crypto';
import {
  type Award,
  type CharacterNames,
  easternDate,
  easternTime,
  inGameName,
  type LootView,
  lootRows,
  MAX_AWARDS,
  matchPeople,
  type NewAward,
  type Night,
  type NightView,
  nameOfItem,
  type PastAward,
  RAID_TYPES,
  raidsOf,
  rollOf,
  shortDate,
  tidyName,
  UNSAFE_IN_NAMES,
  wasReserved,
} from '@raid/shared';
import { z } from 'zod';
import { hash } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update, VersionConflict } from '../storage/store.ts';
import { type TabRecord, writeOnce, writeTab } from './google-tab.ts';
import { itemsFor } from './items.ts';
import { buildRaids, newNightId } from './raids.ts';
import { getNight, type LootRecord, type SignupsRecord } from './records.ts';
import { view } from './view.ts';

const AwardShape = z.object({
  /** Missing for a new award. */
  id: z.string().max(40).optional(),
  itemId: z.number().int().min(1).max(999_999_999),
  item: z.string().trim().max(100),
  character: z
    .string()
    .max(100)
    .refine((x) => !UNSAFE_IN_NAMES.test(x), 'Leave out ; and |')
    .transform(tidyName)
    .pipe(z.string().max(48)),
  personId: z.string().max(40).nullable(),
  raidId: z.string().max(40).nullable(),
  at: z.union([z.iso.date(), z.iso.datetime()]),
  offspec: z.boolean().nullable(),
  roll: z.string().trim().max(20).nullish(),
  source: z.enum(['gargul', 'addon', 'hand']),
  sourceId: z.string().max(60).nullable(),
});

const LootShape = z.object({
  version: z.string().nullable(),
  awards: z.array(AwardShape).max(MAX_AWARDS),
});

const newAwardId = () => randomBytes(6).toString('base64url');

/** Everyone the planner has ever seen, with their main if they are an alt. */
async function everyone(s: Services): Promise<LootView['people']> {
  const people: LootView['people'] = {};
  for (const { value } of await s.store.list<SignupsRecord>('signups')) {
    for (const x of [...value.imported, ...value.manual]) {
      people[x.id] = { name: x.name, player: x.altOf ?? x.id };
    }
  }
  return people;
}

const sameAward = (a: NewAward, b: NewAward) =>
  a.itemId === b.itemId &&
  a.item === b.item &&
  a.character === b.character &&
  a.personId === b.personId &&
  a.raidId === b.raidId &&
  a.at === b.at &&
  a.offspec === b.offspec &&
  (a.roll || null) === (b.roll || null);

const itemOf = (a: NewAward) => a.item || `item ${a.itemId}`;

/** What changed, for the activity log. */
function lootChanges(night: Night, before: Award[] | null, after: Award[]): string[] {
  if (after.length === 0) {
    return before === null
      ? ['recorded that there was no loot']
      : before.length > 0
        ? [`removed all loot (${before.length})`]
        : [];
  }
  const winner = (a: Award) => a.character || 'nobody, disenchanted';
  const raidName = (a: Award) => night.raids.find((r) => r.id === a.raidId)?.name ?? 'no raid';
  const old = new Map((before ?? []).map((a) => [a.id, a]));
  const added = after.filter((a) => !old.has(a.id));
  const changed = after.flatMap((a) => {
    const was = old.get(a.id);
    old.delete(a.id);
    if (!was || sameAward(was, a)) return [];
    const parts = [
      was.character !== a.character || was.personId !== a.personId
        ? `the winner from ${winner(was)} to ${winner(a)}`
        : '',
      was.raidId !== a.raidId ? `the raid from ${raidName(was)} to ${raidName(a)}` : '',
      rollOf(was) !== rollOf(a)
        ? `the roll from ${rollOf(was) ?? 'not known'} to ${rollOf(a) ?? 'not known'}`
        : '',
    ].filter(Boolean);
    return [`changed ${parts.join(' and ') || 'details'} of ${itemOf(a)}`];
  });
  const few = (list: string[], many: string) =>
    list.length <= 5 ? list : [...list.slice(0, 5), `${many} ${list.length - 5} more`];
  return [
    ...(added.length > 3
      ? [`recorded ${added.length} items of loot`]
      : added.map((a) => `recorded ${itemOf(a)} for ${winner(a)}`)),
    ...few(changed, 'changed'),
    ...few(
      [...old.values()].map((a) => `removed ${itemOf(a)}, won by ${winner(a)}`),
      'removed',
    ),
  ];
}

/** Checks one award against the night. What was already saved stays valid, even if rosters moved. */
function checkAward(data: NightView, was: Award | undefined, award: NewAward, known: Set<string>) {
  if (award.personId && award.personId !== was?.personId && !known.has(award.personId)) {
    throw new UserError(400, `Pick who won ${itemOf(award)} again`);
  }
  if (award.personId && !award.character) {
    throw new UserError(400, `Enter who won ${itemOf(award)}`);
  }
  const moved = award.raidId !== was?.raidId || award.personId !== was?.personId;
  if (award.raidId && moved && !raidsOf(data, award.personId).some((r) => r.id === award.raidId)) {
    throw new UserError(400, `${award.character} was not in that raid. Pick the raid again`);
  }
}

/**
 * A winner's full name also helps the addon and later nights. A name that is already known stays,
 * so an alt never replaces a main.
 */
async function rememberNames(s: Job, data: NightView, awards: Award[]) {
  const signups = [...data.signups, ...data.gone];
  const sheets = data.sheets.map((x) => matchPeople(signups, x.reserves, data.matches).people);
  const saved = (await s.store.get<CharacterNames>('characters', 'guild'))?.value ?? {};
  const names: CharacterNames = {};
  for (const { personId, character, source } of awards) {
    const person = signups.find((p) => p.id === personId);
    // Invites need a first and a last name.
    if (!person || source === 'hand' || !character.includes(' ') || names[person.id]) continue;
    const known = sheets.some((people) =>
      people.some((p) => p.id === person.id && inGameName(p, saved)),
    );
    if (known || saved[person.id]) continue;
    names[person.id] = character;
  }
  if (Object.keys(names).length === 0) return;
  await update<CharacterNames>(s.store, 'characters', 'guild', {}, (now) => ({ ...names, ...now }));
  for (const [id, name] of Object.entries(names)) {
    s.did(`set the in-game name of ${signups.find((p) => p.id === id)?.name} to ${name}`);
  }
}

/** Replaces the night's list of awards. An empty list says there was no loot. */
export async function saveLoot(s: Job, id: string, body: unknown) {
  const input = check(LootShape, body);
  const data = await view(s, id, false);
  if ((data.loot?.version ?? null) !== input.version) throw new VersionConflict();
  const before = data.loot?.awards ?? null;
  const old = new Map((before ?? []).map((a) => [a.id, a]));
  const known = new Set([...data.signups, ...data.gone].map((p) => p.id));
  if (input.awards.some((a) => a.personId && !known.has(a.personId))) {
    for (const person of Object.keys(await everyone(s))) known.add(person);
  }
  const used = new Set<string>();
  const awards = input.awards.map((sent): Award => {
    const was = old.get(sent.id ?? '');
    const { id: _, ...award } = {
      ...sent,
      item: nameOfItem(sent.itemId, data.sheets) || sent.item,
    };
    checkAward(data, was, award, known);
    if (was && sameAward(was, award) && !used.has(was.id)) {
      used.add(was.id);
      return was;
    }
    const awardId = was && !used.has(was.id) ? was.id : newAwardId();
    used.add(awardId);
    return { ...award, id: awardId, reserved: wasReserved(data, award) };
  });
  await s.store.put<LootRecord>('loot', id, { awards }, input.version);
  const changes = lootChanges(data.night, before, awards);
  if (changes.length > 0) s.did(changes.join('; '), data.night);
  await rememberNames(
    s,
    data,
    awards.filter((a) => !old.has(a.id)),
  );
  await writeLootTab(s);
}

const RecordShape = z.object({
  typeId: z.enum(RAID_TYPES.map((t) => t.id) as [string, ...string[]]),
  date: z.iso.date(),
});

/** When most raids start. Only the day matters, because nobody says when the raid was. */
const USUAL_START = '20:00';

/** Makes a place for the loot of a raid nobody planned, or finds the one for that raid and day. */
export async function recordLootOnly(s: Job, body: unknown): Promise<{ id: string }> {
  const { typeId, date } = check(RecordShape, body);
  if (date > easternDate(s.now().toISOString())) {
    throw new UserError(400, 'Pick a day that is not in the future');
  }
  const saved = (await s.store.list<Night>('night')).find(
    ({ value: n }) =>
      n.lootOnly && easternDate(n.startTime) === date && n.raids.some((r) => r.typeId === typeId),
  );
  if (saved) return { id: saved.id };
  const title = RAID_TYPES.find((t) => t.id === typeId)?.name ?? '';
  const startTime = easternTime(date, USUAL_START);
  const id = newNightId();
  const night: Night = {
    id,
    title,
    startTime,
    eventId: null,
    status: 'finished',
    raids: buildRaids([{ typeId, name: title }], startTime, await settingsOf(s)),
    lootOnly: true,
  };
  await s.store.put('night', id, night, null);
  s.did(`started a loot-only record for ${shortDate(startTime)}`, night);
  return { id };
}

/**
 * Every award of every night, newest first. A night's id is the link to its page, which officers
 * share themselves, so nobody else gets it here.
 */
export async function lootView(s: Services, officer: boolean): Promise<LootView> {
  const [loot, nights, names] = await Promise.all([
    s.store.list<LootRecord>('loot'),
    s.store.list<Night>('night'),
    everyone(s),
  ]);
  const nightOf = new Map(nights.map((n) => [n.id, n.value]));
  const awards = loot
    .flatMap(({ id, value }): PastAward[] => {
      const night = nightOf.get(id);
      if (!night) return [];
      const { title, startTime } = night;
      return value.awards.map((a) => ({
        ...a,
        night: { id: officer ? id : null, title, startTime },
        raid: night.raids.find((r) => r.id === a.raidId)?.name ?? null,
      }));
    })
    .sort((a, b) => b.night.startTime.localeCompare(a.night.startTime));
  const items = await itemsFor(
    s,
    awards.map((a) => a.itemId),
  );
  const winners = new Set(awards.flatMap((a) => (a.personId ? [a.personId] : [])));
  const people: LootView['people'] = {};
  for (const id of winners) {
    const person = names[id];
    if (!person) continue;
    people[id] = person;
    const main = names[person.player];
    if (main) people[person.player] = main;
  }
  return {
    awards: awards.map((a) => ({ ...a, item: a.item || (items[a.itemId]?.name ?? '') })),
    people,
    items,
  };
}

/** Its record sits beside the nights' tabs, whose ids are longer. */
export const LOOT_TAB = 'loot';

/** Brings the Loot tab up to date. A problem is saved for the night's page to show. */
export const writeLootTab = (s: Services, force = false) =>
  writeOnce(s, LOOT_TAB, force, async (spreadsheetId, google, written) => {
    const rows = lootRows(await lootView(s, true));
    const print = hash(JSON.stringify([spreadsheetId, rows]));
    if (print !== written) await google.writeList(spreadsheetId, LOOT_TAB, 'Loot', rows);
    return print;
  });

/** Writes everything this night is part of again. */
export async function retryGoogle(s: Job, id: string) {
  const { value: night } = await getNight(s, id);
  await writeTab(s, id, true);
  if (await s.store.get('loot', id)) await writeLootTab(s, true);
  const tab = await s.store.get<TabRecord>('tab', id);
  if (tab && !tab.value.error) s.did('updated the Google Sheet', night);
}
