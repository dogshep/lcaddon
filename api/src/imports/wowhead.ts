import type { ItemInfo } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { parse } from '../shapes.ts';
import type { Fetcher } from './fetch.ts';

const Item = z.object({
  name: z.string().trim().min(1).max(100),
  // It becomes part of a picture's address.
  icon: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  quality: z.number().int().min(0).max(8),
});

/** Asks for one item by its number. Nothing about the guild is sent. */
export async function readItem(get: Fetcher, itemId: number): Promise<ItemInfo> {
  const item = parse(Item, await get(`https://nether.wowhead.com/forever/tooltip/item/${itemId}`));
  if (!item) throw new UserError(502, 'Wowhead sent data this tool does not understand');
  return item;
}
