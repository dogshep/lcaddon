import { easternTime } from '../schedule.ts';
import { isAddonLoot, readAddonLoot } from './addon.ts';

/** One award as an export says it. */
export interface ReadAward {
  itemId: number;
  /** Without the realm. Empty if the item was disenchanted. */
  character: string;
  /** A date, or a full time if the export has one. */
  at: string;
  offspec: boolean | null;
  /** What Gargul calls the winning roll, such as MS. Only the Detailed format says it. */
  roll?: string | null;
  /** The item's name, if the export has it. */
  item?: string;
  /** The award's id, if the export is from the guild's own addon. */
  sourceId?: string;
}

export interface ReadLoot {
  /** The softres.it sheet the export is for, if it says so. */
  sheetId: string | null;
  awards: ReadAward[];
  /** Lines that are something else, such as chat text. */
  ignored: number;
  /** Lines that look like awards but could not be read. */
  unread: string[];
  /** The night and raid that the guild's own addon says it is for. */
  from?: { nightId: string | null; raid: number | null };
  /** Ids of awards that the loot master took back in the game. */
  undone?: string[];
  /** Boss kills that the guild's own addon noted. */
  kills?: BossKill[];
}

export interface BossKill {
  at: string;
  boss: string;
  /** Full in-game names of everyone who was there. */
  names: string[];
}

/** Says what is wrong with pasted text, in words an officer can act on. */
export class LootTextError extends Error {}

const MAX_TEXT = 1_000_000;
const TOO_LONG = 'That text is too long. Paste the loot of one night at a time';
const UNKNOWN =
  'That is not a Gargul export. In the game, type /gl export, choose Detailed (JSON), copy all of the text and paste it here';

const CUT_OFF =
  'Part of that export is missing. In the game, type /gl export, copy all of the text and paste it here';

const HEADING = /^datetime,character,itemid,offspec,id$/i;
const DISENCHANTED = /^(?:_?disenchanted|\|+de\|+)$/i;
/** Gargul's other formats write the first number for the second. */
const SAME_ITEM: Record<number, number> = { 18423: 18422 };
const MAX_ROLL = 20;

/** A character name has no hyphen, so what follows one is the realm. */
function characterOf(name: string): string {
  const own = (name.split('-')[0] ?? '').trim().replace(/\s+/g, ' ');
  return DISENCHANTED.test(own) ? '' : own;
}

function dayOf(text: string): string | null {
  const [, date = '', time] =
    text.match(/^(\d{4}-\d\d-\d\d)(?:[ T]([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?)?$/) ?? [];
  const day = new Date(`${date}T00:00:00Z`);
  // The second check catches dates such as February 31.
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;
  // Gargul writes the loot master's own clock, and the guild raids on Eastern time.
  return time ? easternTime(date, text.slice(11, 16)) : date;
}

function readLine(line: string): ReadAward | null {
  const [when = '', name = '', item = '', offspec = ''] = line
    .split(',')
    .map((x) => x.trim().replace(/^"(.*)"$/, '$1'));
  const at = dayOf(when);
  if (!at || !name || !/^[1-9]\d{0,8}$/.test(item)) return null;
  return {
    itemId: Number(item),
    character: characterOf(name),
    at,
    offspec: offspec === '1' ? true : offspec === '0' ? false : null,
  };
}

function readHistory(text: string): ReadLoot {
  const read: ReadLoot = { sheetId: null, awards: [], ignored: 0, unread: [] };
  let headings = 0;
  for (const line of text.split(/\r?\n/).map((x) => x.trim())) {
    if (!line) continue;
    if (HEADING.test(line.replaceAll('"', ''))) headings++;
    else if (line.split(',').length !== 5) read.ignored++;
    else {
      const award = readLine(line);
      if (award) read.awards.push(award);
      else read.unread.push(line);
    }
  }
  if (read.awards.length === 0 && headings === 0) throw new LootTextError(UNKNOWN);
  return read;
}

/** Stops unpacking at the limit, so a small text cannot fill the memory. */
async function unpack(text: string): Promise<string> {
  const packed = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));
  const decoder = new TextDecoder();
  let size = 0;
  let out = '';
  for (const parts = reader.getReader(); ; ) {
    const { done, value } = await parts.read();
    if (done) return out + decoder.decode();
    size += value.length;
    if (size > MAX_TEXT) {
      await parts.cancel();
      throw new LootTextError(TOO_LONG);
    }
    out += decoder.decode(value, { stream: true });
  }
}

/** The result Gargul makes for a softres.it sheet: packed JSON. */
async function readSheetResult(text: string): Promise<ReadLoot> {
  let data: { ID?: unknown; data?: unknown };
  try {
    data = JSON.parse(await unpack(text));
  } catch (error) {
    throw error instanceof LootTextError ? error : new LootTextError(UNKNOWN);
  }
  if (typeof data?.ID !== 'string' || !Array.isArray(data.data)) throw new LootTextError(UNKNOWN);
  const read: ReadLoot = { sheetId: data.ID, awards: [], ignored: 0, unread: [] };
  for (const x of data.data) {
    const itemId = Number(x?.itemID);
    const time = new Date(Number(x?.timestamp) * 1000);
    if (
      Number.isSafeInteger(itemId) &&
      itemId > 0 &&
      typeof x.awardedTo === 'string' &&
      x.awardedTo.trim() &&
      time.getTime() > 0
    ) {
      const character = characterOf(x.awardedTo);
      read.awards.push({ itemId, character, at: time.toISOString(), offspec: null });
    } else read.unread.push(`Item ${x?.itemID ?? 'without a number'}`);
  }
  return read;
}

const textOf = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

/**
 * What the winner rolled as. Only the loot master's own Gargul keeps the winning roll's type, but
 * everyone's keeps the rolls. A winner who rolled in two ways is told apart by the off-spec flag.
 */
function rollType(award: { winningRollType?: unknown; Rolls?: unknown; OS?: unknown }, by: string) {
  const known = textOf(award.winningRollType);
  if (known && known !== '-') return known.slice(0, MAX_ROLL);
  const rolls = Array.isArray(award.Rolls) ? award.Rolls : [];
  const types = new Set(
    rolls
      .filter((r) => characterOf(textOf(r?.player)).toLowerCase() === by.toLowerCase())
      .map((r) => textOf(r?.classification))
      .filter((type) => type && (type === 'OS') === (award.OS === true)),
  );
  return types.size === 1 ? ([...types][0]?.slice(0, MAX_ROLL) ?? null) : null;
}

/** The Detailed format: a list with everything Gargul knows. Who else rolled is not kept. */
function readDetailed(text: string): ReadLoot {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new LootTextError(CUT_OFF);
  }
  if (!Array.isArray(data)) throw new LootTextError(UNKNOWN);
  const read: ReadLoot = { sheetId: null, awards: [], ignored: 0, unread: [] };
  for (const x of data) {
    const itemId = Number(x?.itemID);
    const time = new Date(Number(x?.timestamp) * 1000);
    const winner = textOf(x?.awardedTo);
    if (!Number.isSafeInteger(itemId) || itemId <= 0 || !winner || !(time.getTime() > 0)) {
      read.unread.push(`Item ${x?.itemID ?? 'without a number'}`);
      continue;
    }
    read.awards.push({
      itemId: SAME_ITEM[itemId] ?? itemId,
      item: textOf(x.itemLink).match(/\[(.{1,100}?)\]/)?.[1] ?? '',
      character: characterOf(winner),
      at: time.toISOString(),
      offspec: typeof x.OS === 'boolean' ? x.OS : null,
      roll: rollType(x, characterOf(winner)),
    });
  }
  // Gargul writes them in no order.
  read.awards.sort((a, b) => a.at.localeCompare(b.at));
  return read;
}

/** Reads what a loot master copied from Gargul or from the guild's own addon. */
export async function readLoot(pasted: string): Promise<ReadLoot> {
  const text = pasted.trim();
  if (text.length > MAX_TEXT) throw new LootTextError(TOO_LONG);
  if (isAddonLoot(text)) return readAddonLoot(text);
  if (text.startsWith('[')) return readDetailed(text);
  const oneWord = text.replace(/\s+/g, '');
  const packed = oneWord.length >= 20 && /^[A-Za-z0-9+/]+={0,2}$/.test(oneWord);
  return packed ? readSheetResult(oneWord) : readHistory(text);
}
