import { LootTextError, type ReadLoot } from './gargul.ts';

/** The first line of what the guild's own addon copies. See specs/004-in-game-addon/contracts/loot-text.md. */
const FIRST = /^LASTCALL-LOOT;(\d+)$/;
const VERSION = 1;
const DISENCHANTED = '*disenchanted';
const CUT_OFF =
  'Part of that text is missing. In the game, select Copy loot again, copy all of it and paste it here';

export const isAddonLoot = (text: string) => text.startsWith('LASTCALL-LOOT');

/** Reads what Copy loot in the guild's addon wrote. */
export function readAddonLoot(text: string): ReadLoot {
  const lines = text
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const version = Number(lines[0]?.match(FIRST)?.[1]);
  if (version > VERSION) {
    throw new LootTextError('This page does not know that version yet. Reload it and try again');
  }
  if (!version || lines.at(-1) !== `end;${lines.length - 1}`) throw new LootTextError(CUT_OFF);

  const read: ReadLoot = { sheetId: null, awards: [], ignored: 0, unread: [], undone: [] };
  for (const line of lines.slice(1, -1)) {
    const [kind, ...fields] = line.split(';');
    if (kind === 'for') {
      const [night = '', raid = ''] = fields;
      read.from = { nightId: night || null, raid: Number(raid) || null };
    } else if (kind === 'undone' && fields[0]) {
      read.undone?.push(fields[0]);
    } else if (kind === 'kill') {
      const [seconds, boss = '', ...names] = fields;
      const at = new Date(Number(seconds) * 1000);
      if (!(at.getTime() > 0)) read.unread.push(line);
      else
        read.kills = [
          ...(read.kills ?? []),
          { at: at.toISOString(), boss, names: names.filter(Boolean) },
        ];
    } else if (kind === 'award') {
      const [id = '', seconds, item, name = '', winner = '', off] = fields;
      const at = new Date(Number(seconds) * 1000);
      const itemId = Number(item);
      if (!id || !winner || !Number.isSafeInteger(itemId) || itemId <= 0 || !(at.getTime() > 0)) {
        read.unread.push(line);
        continue;
      }
      read.awards.push({
        itemId,
        item: name,
        character: winner === DISENCHANTED ? '' : winner,
        at: at.toISOString(),
        offspec: winner === DISENCHANTED ? null : off === '1',
        sourceId: id.slice(0, 60),
      });
    }
  }
  return read;
}
