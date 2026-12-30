import type { ItemInfo, Items } from '@raid/shared';
import { readItem } from '../imports/wowhead.ts';
import type { Services } from '../services.ts';
import { update } from '../storage/store.ts';

/** Every item ever looked up. `failedAt` is when Wowhead last could not say what it is. */
type ItemsRecord = Record<number, ItemInfo | { failedAt: string }>;

const RETRY_MS = 3_600_000;
const AT_ONCE = 10;
/** A page never waits long for names and pictures. */
const WAIT_MS = 4_000;

function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Wowhead is slow')), WAIT_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Asks Wowhead about items, and stops once it answers nothing. */
async function lookUp(s: Services, ids: number[]): Promise<ItemsRecord> {
  const found: ItemsRecord = Object.fromEntries(
    ids.map((id) => [id, { failedAt: s.now().toISOString() }]),
  );
  for (let i = 0; i < ids.length; i += AT_ONCE) {
    const some = ids.slice(i, i + AT_ONCE);
    const answers = await Promise.allSettled(some.map((id) => inTime(readItem(s.get, id))));
    for (const [n, answer] of answers.entries()) {
      if (answer.status === 'fulfilled') found[some[n] ?? 0] = answer.value;
    }
    if (answers.every((x) => x.status === 'rejected')) break;
  }
  return found;
}

/**
 * Names and icons of these items. Each is looked up once and then remembered. Loot has to show
 * without them, so a problem only leaves items out.
 */
export async function itemsFor(s: Services, itemIds: number[]): Promise<Items> {
  const ids = [...new Set(itemIds)];
  if (ids.length === 0) return {};
  let known: ItemsRecord = {};
  try {
    known = (await s.store.get<ItemsRecord>('items', 'guild'))?.value ?? {};
    const now = s.now().getTime();
    const missing = ids.filter((id) => {
      const item = known[id];
      return !item || ('failedAt' in item && now - Date.parse(item.failedAt) >= RETRY_MS);
    });
    if (missing.length > 0) {
      const found = await lookUp(s, missing);
      known = { ...known, ...found };
      await update<ItemsRecord>(s.store, 'items', 'guild', {}, (saved) => ({ ...saved, ...found }));
    }
  } catch (error) {
    s.log(error);
  }
  return Object.fromEntries(
    ids.flatMap((id) => {
      const item = known[id];
      return item && 'name' in item ? [[id, item]] : [];
    }),
  );
}
