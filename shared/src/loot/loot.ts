import { type CharacterNames, tidyName } from '../characters.ts';
import { itemName, RAID_ITEMS } from '../game-data/items.ts';
import { characterKey, matchPeople } from '../matching.ts';
import { easternDate } from '../schedule.ts';
import type { Raid, Sheet } from '../types.ts';
import type { NightView } from '../view.ts';
import type { ReadAward, ReadLoot } from './gargul.ts';

/** One item and who got it. */
export interface Award {
  id: string;
  itemId: number;
  /** Empty if unknown. */
  item: string;
  /** The winner's name in the game. Empty if the item was disenchanted. */
  character: string;
  /** The winner's signup id, or null for a pug nobody matched. */
  personId: string | null;
  raidId: string | null;
  /** A date, or a full time. */
  at: string;
  /** Whether the winner had reserved it. */
  reserved: boolean;
  /** Null if the export does not say. */
  offspec: boolean | null;
  /** What the winning roll was, such as MS. Missing or null if nobody said. */
  roll?: string | null;
  source: 'gargul' | 'addon' | 'hand';
  /** The award's id in the guild's own addon. */
  sourceId: string | null;
}

/** An award before the server has given it an id and checked it against the reserves. */
export type NewAward = Omit<Award, 'id' | 'reserved'>;

/** What Wowhead says about an item. */
export interface ItemInfo {
  name: string;
  /** The name of its picture on Wowhead's image site. */
  icon: string;
  /** 0 is poor and 5 is legendary. */
  quality: number;
}

/** By item number. Items nobody could look up are left out. */
export type Items = Record<number, ItemInfo>;

export interface NightLoot {
  awards: Award[];
  version: string;
}

/** An award with where it is from, for looking across nights. */
export interface PastAward extends Award {
  /** The id is only sent to officers. */
  night: { id: string | null; title: string; startTime: string };
  raid: string | null;
}

export interface LootView {
  /** Newest first. */
  awards: PastAward[];
  /** Everyone who won something. `player` is the main's id, for an alt. */
  people: Record<string, { name: string; player: string }>;
  items: Items;
}

export const MAX_AWARDS = 300;

/** The parts of a night that decide who won what and where. */
export type LootNight = Pick<
  NightView,
  'night' | 'signups' | 'gone' | 'rosters' | 'sheets' | 'matches'
>;

const HOUR_MS = 3_600_000;
const BEFORE = 2 * HOUR_MS;
const AFTER = 10 * HOUR_MS;

export const itemLink = (itemId: number) => `https://www.wowhead.com/forever/item=${itemId}`;

export const itemIcon = (icon: string) =>
  `https://wow.zamimg.com/images/wow/icons/medium/${icon}.jpg`;

/** What to show as the roll. An award is only MS if the export or an officer said so. */
export const rollOf = (a: Pick<Award, 'roll' | 'offspec'>) => a.roll || (a.offspec ? 'OS' : null);

const isTime = (at: string) => at.length > 10;
export const awardDay = (at: string) => (isTime(at) ? easternDate(at) : at);

/**
 * Where the winner may have won it: the raids whose roster has them or where they raided, or every raid for a pug,
 * a late stand-in or an item nobody won.
 */
export function raidsOf(view: Pick<LootNight, 'night' | 'rosters'>, personId: string | null) {
  const own = view.night.raids.filter(
    (r) =>
      view.rosters.slots[r.id]?.some((slot) => slot && slot.id === personId) ||
      view.night.raided?.[r.id]?.some((id) => id === personId),
  );
  return own.length > 0 ? own : view.night.raids;
}

const onRoster = (view: LootNight, personId: string) =>
  Object.values(view.rosters.slots).some((slots) => slots.some((s) => s?.id === personId));

const dropsIn = (itemId: number, raid: Raid, sheets: Sheet[]) =>
  RAID_ITEMS[raid.typeId]?.[itemId] !== undefined ||
  sheets.some((s) => s.id === raid.sheetId && s.reserves.some((r) => r.itemId === itemId));

/** The one raid it can be from, or null if an officer has to say. */
export function findRaid(view: LootNight, personId: string | null, itemId: number): Raid | null {
  const possible = raidsOf(view, personId);
  if (possible.length === 1) return possible[0] ?? null;
  const dropping = possible.filter((r) => dropsIn(itemId, r, view.sheets));
  return dropping.length === 1 ? (dropping[0] ?? null) : null;
}

export const nameOfItem = (itemId: number, sheets: Sheet[]) =>
  itemName(itemId) ||
  (sheets.flatMap((s) => s.reserves).find((r) => r.itemId === itemId)?.item ?? '');

/** Whether the winner reserved the item for that raid, or for any of the night's if it is unknown. */
export function wasReserved(view: LootNight, award: NewAward): boolean {
  if (!award.character && !award.personId) return false;
  const raid = view.night.raids.find((r) => r.id === award.raidId);
  const sheets = raid ? view.sheets.filter((s) => s.id === raid.sheetId) : view.sheets;
  const everyone = [...view.signups, ...view.gone];
  return sheets.some((sheet) => {
    const { people } = matchPeople(everyone, sheet.reserves, view.matches);
    return [
      ...(people.find((p) => p.id === award.personId)?.reserves ?? []),
      ...sheet.reserves.filter((r) => characterKey(r.character) === characterKey(award.character)),
    ].some((r) => r.itemId === award.itemId);
  });
}

export interface LootContext {
  view: LootNight & Pick<NightView, 'loot'>;
  /** Nights that start within a day of this one. */
  others: LootNight[];
  /** In-game names officers entered. */
  names: CharacterNames;
  /** Every award saved before, on any night. */
  past: Pick<Award, 'character' | 'personId'>[];
  /** Who an officer just said a character is. Null is a pug. */
  picks: Record<string, string | null>;
}

export interface CheckedAward {
  /** Its place in the export. */
  index: number;
  award: NewAward;
  /** The page does not know this character. */
  unknown: boolean;
  /** Whether to save it unless the officer says otherwise. */
  selected: boolean;
  /** Why an officer should look at it first. */
  why: 'day-after' | 'other-night' | null;
}

export interface CheckedLoot {
  awards: CheckedAward[];
  /** Awards from other nights. */
  leftOut: number;
  /** Awards this night already has. */
  saved: number;
  /** Rolls the export knows, for awards that were saved without one. */
  rolls: (Pick<Award, 'id' | 'offspec'> & { roll: string })[];
  /** Saved awards that were taken back in the game since. */
  undone: Award[];
}

type Lookup = (character: string) => string | null | undefined;

/** Finds who a character is. Each step is only used if the ones before it know nothing. */
export function characterLookup({ view, others, names, past, picks }: LootContext): Lookup {
  const step = (pairs: (readonly [string | null | undefined, string | null])[]) => {
    const found = new Map<string, Set<string>>();
    for (const [character, id] of pairs) {
      if (!character || !id) continue;
      const key = characterKey(character);
      found.set(key, (found.get(key) ?? new Set()).add(id));
    }
    return found;
  };
  const nights = [view, ...others];
  const steps = [
    step([
      ...Object.entries(names).map(([id, name]) => [name, id] as const),
      ...nights.flatMap((n) =>
        n.sheets.flatMap((s) =>
          matchPeople([...n.signups, ...n.gone], s.reserves, n.matches).people.map(
            (p) => [p.character, p.id] as const,
          ),
        ),
      ),
    ]),
    step(past.map((a) => [a.character, a.personId] as const)),
    step(nights.flatMap((n) => [...n.signups, ...n.gone].map((p) => [p.name, p.id] as const))),
  ];
  return (character) => {
    const key = characterKey(character);
    if (key in picks) return picks[key];
    const ids = steps.map((s) => s.get(key)).find((x) => x);
    // Two people with one name is a question for the officer.
    return ids?.size === 1 ? [...ids][0] : undefined;
  };
}

/** Whether an award can be from this night, going by its date or time alone. */
function fits(view: LootNight, others: LootNight[], at: string): 'yes' | 'day-after' | 'no' {
  const starts = (n: LootNight) => n.night.raids.map((r) => new Date(r.startTime).getTime());
  const first = Math.min(...starts(view));
  // Nobody said when a loot-only raid started, so only its day counts.
  if (!isTime(at) || view.night.lootOnly) {
    const day = awardDay(at);
    const night = new Date(`${easternDate(new Date(first).toISOString())}T00:00:00Z`);
    if (day === night.toISOString().slice(0, 10)) return 'yes';
    night.setUTCDate(night.getUTCDate() + 1);
    return day === night.toISOString().slice(0, 10) ? 'day-after' : 'no';
  }
  const time = new Date(at).getTime();
  const otherStarts = others.filter((n) => !n.night.lootOnly).map((n) => Math.min(...starts(n)));
  const from = otherStarts.some((t) => t < first && t > first - AFTER) ? first : first - BEFORE;
  const next = Math.min(...otherStarts.filter((t) => t > first));
  const until = Math.min(Math.max(...starts(view)) + AFTER, next);
  return time >= from && time < until ? 'yes' : 'no';
}

/** Decides between nights that both fit: by roster, then by item. */
function whichNight(
  view: LootNight,
  rivals: LootNight[],
  personId: string | null | undefined,
  itemId: number,
): 'this' | 'other' | 'unsure' {
  if (rivals.length === 0) return 'this';
  let nights = [view, ...rivals];
  const been = nights.filter((n) => personId && onRoster(n, personId));
  // A loot-only raid has no roster, so nobody can say they were not there.
  if (been.length > 0) nights = nights.filter((n) => n.night.lootOnly || been.includes(n));
  if (nights.length > 1) {
    const dropping = nights.filter((n) =>
      raidsOf(n, personId ?? null).some((r) => dropsIn(itemId, r, n.sheets)),
    );
    if (dropping.length > 0) nights = dropping;
  }
  if (!nights.includes(view)) return 'other';
  return nights.length === 1 ? 'this' : 'unsure';
}

const sameWinner = (
  a: Pick<Award, 'character' | 'personId'>,
  b: Pick<Award, 'character' | 'personId'>,
) =>
  (a.personId !== null && a.personId === b.personId) ||
  characterKey(a.character) === characterKey(b.character);

/** Works out what to save from an export. Nothing is saved yet. */
export function checkLoot(read: ReadLoot, context: LootContext): CheckedLoot {
  const { view, others } = context;
  const who = characterLookup(context);
  const sheets = [view, ...others].flatMap((n) => n.sheets);
  const result: CheckedLoot = { awards: [], leftOut: 0, saved: 0, rolls: [], undone: [] };
  // The guild's own addon says which night and raid it is, so nothing has to be guessed.
  const told = read.from?.nightId ? read.from : null;
  const toldRaid = view.night.raids[(told?.raid ?? 0) - 1];

  const place = (x: ReadAward, index: number): CheckedAward | null => {
    if (told && told.nightId !== view.night.id) return null;
    const when = told ? 'yes' : fits(view, others, x.at);
    if (when === 'no') return null;
    const person = x.character ? who(x.character) : null;
    const rivals = (told ? [] : others).filter((n) => {
      const rest = [view, ...others].filter((o) => o !== n);
      return fits(n, rest, x.at) === 'yes';
    });
    const night = when === 'yes' ? whichNight(view, rivals, person, x.itemId) : 'this';
    if (night === 'other') return null;
    // The server takes only a raid the winner can have been in.
    const inToldRaid = toldRaid && raidsOf(view, person ?? null).includes(toldRaid);
    const why = when === 'day-after' ? when : night === 'unsure' ? 'other-night' : null;
    return {
      index,
      unknown: person === undefined,
      selected: why === null,
      why,
      award: {
        itemId: x.itemId,
        item: nameOfItem(x.itemId, sheets) || (x.item ?? ''),
        character: tidyName(x.character),
        personId: person ?? null,
        raidId: (inToldRaid ? toldRaid : findRaid(view, person ?? null, x.itemId))?.id ?? null,
        at: x.at,
        offspec: x.offspec,
        roll: x.roll ?? null,
        source: x.sourceId ? 'addon' : 'gargul',
        sourceId: x.sourceId ?? null,
      },
    };
  };

  const found = read.awards.flatMap((x, i) => {
    const row = place(x, i);
    if (!row) result.leftOut++;
    return row ? [row] : [];
  });
  // Each saved award accounts for one in the export, so a second copy of an item still counts.
  // Awards from the night itself go first, because the ones from the day after are less certain.
  const saved = [...(view.loot?.awards ?? [])];
  const known = new Set<CheckedAward>();
  // An id is certain, also after an officer corrected the winner, so ids go before everything else.
  for (const row of found) {
    const id = row.award.sourceId;
    const i = id ? saved.findIndex((a) => a.sourceId === id) : -1;
    if (i < 0) continue;
    saved.splice(i, 1);
    known.add(row);
  }
  const takenBack = new Set(read.undone);
  result.undone = saved.filter((a) => a.sourceId && takenBack.has(a.sourceId));
  for (const row of [...found].sort((a, b) => Number(b.selected) - Number(a.selected))) {
    if (known.has(row)) continue;
    // Two ids from the addon are two awards, even of the same item to the same person.
    const i = saved.findIndex(
      (a) =>
        a.itemId === row.award.itemId &&
        sameWinner(a, row.award) &&
        !(a.sourceId && row.award.sourceId),
    );
    if (i < 0) continue;
    const [was] = saved.splice(i, 1);
    known.add(row);
    const { roll, offspec } = row.award;
    // An officer may have marked it off-spec, and that stays.
    if (was && roll && !was.roll && !(was.offspec && !offspec)) {
      result.rolls.push({ id: was.id, roll, offspec });
    }
  }
  result.saved = known.size;
  result.awards = found.filter((row) => !known.has(row));
  return result;
}

const YES_NO = (x: boolean | null) => (x === null ? '' : x ? 'Yes' : 'No');

/** The Loot tab of the guild's Google Sheet, with the headings first. */
export const lootRows = ({ awards, people }: LootView): (string | number)[][] => [
  [
    'Date',
    'Raid night',
    'Raid',
    'Item',
    'Item number',
    'Winner',
    'Person',
    'Reserved',
    'Off-spec',
    'Roll',
  ],
  ...awards.map((a) => [
    awardDay(a.at),
    a.night.title,
    a.raid ?? '',
    a.item,
    a.itemId,
    a.character || 'Disenchanted',
    (a.personId && people[people[a.personId]?.player ?? '']?.name) || '',
    a.character ? YES_NO(a.reserved) : '',
    a.character ? YES_NO(a.offspec) : '',
    (a.character && rollOf(a)) || '',
  ]),
];
