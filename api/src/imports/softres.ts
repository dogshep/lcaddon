import type { Reserve } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import type { Fetcher } from './fetch.ts';

/** Accepts a sheet link, or just its ID. */
export function sheetIdFrom(link: string): string {
  const id = link
    .trim()
    .match(/^(?:https?:\/\/(?:www\.)?softres\.it\/raid\/)?([A-Za-z0-9]{5,16})\/?$/)?.[1];
  if (!id) throw new UserError(400, 'That is not a softres.it raid link');
  return id;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let field = '';
  let quoted = false;
  const endField = () => {
    rows.at(-1)?.push(field);
    field = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') endField();
    else if (c === '\n') {
      endField();
      rows.push([]);
    } else if (c !== '\r') field += c;
  }
  endField();
  return rows.filter((r) => r.some((f) => f !== ''));
}

const NEEDED = ['Item', 'ItemId', 'From', 'Name', 'Class', 'Spec'];

export function parseReserves(text: string, toId: (discordId: string) => string): Reserve[] {
  const [head = [], ...rows] = parseCsv(text.replace(/^\uFEFF/, '').trim());
  if (!NEEDED.every((name) => head.includes(name))) {
    throw new UserError(400, 'That is not a softres.it CSV export');
  }
  const at = new Map(head.map((name, i) => [name, i]));
  return rows.flatMap((row) => {
    const get = (name: string) => row[at.get(name) ?? -1]?.trim() ?? '';
    const itemId = Number(get('ItemId'));
    if (!get('Name') || !Number.isInteger(itemId) || itemId <= 0) return [];
    const discordId = get('DiscordId');
    return [
      {
        character: get('Name'),
        playerId: /^\d{17,20}$/.test(discordId) ? toId(discordId) : null,
        className: get('Class'),
        spec: get('Spec'),
        itemId,
        item: get('Item'),
        boss: get('From'),
      },
    ];
  });
}

const EmptySheet = z.object({ hide_reserves: z.literal(false), reserves: z.array(z.any()).max(0) });

function isEmptySheet(text: string): boolean {
  try {
    return EmptySheet.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}

export async function readSheet(
  get: Fetcher,
  sheetId: string,
  toId: (discordId: string) => string,
): Promise<Reserve[]> {
  const sheet = `https://softres.it/api/raid/${sheetId}`;
  const text = await get(`${sheet}/csv`);
  try {
    return parseReserves(text, toId);
  } catch {
    // A sheet nobody has used yet has no CSV headings. Check that it really is empty,
    // so a bad answer never wipes reserves that were already read.
    if (isEmptySheet(await get(sheet))) return [];
    throw new UserError(502, 'softres.it sent data this tool does not understand');
  }
}
