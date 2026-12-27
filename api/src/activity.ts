import { randomBytes } from 'node:crypto';
import type { ActivityEntry, ActivityView, Who } from '@raid/shared';
import type { Services } from './services.ts';

export type NewEntry = Pick<ActivityEntry, 'text' | 'night'>;

/** Automatic posts are nobody's change. */
export const SCHEDULE: Who = { id: 'schedule', name: 'Weekly schedule' };

const PAGE = 50;
/** How many entries one request looks through when a filter leaves most of them out. */
const LOOK_THROUGH = 1000;
const KEEP_MONTHS = 12;
/** Far enough ahead that the countdown below stays positive. */
const END_OF_TIME = 9_999_999_999_999;

/** Counts down, because storage only sorts upward and the newest entry must come first. */
const countdown = (time: Date) => String(END_OF_TIME - time.getTime()).padStart(13, '0');

/** The change is already made, so a failure here must not look like the change failed. */
export async function record(s: Services, who: Who, entries: NewEntry[]) {
  const now = s.now();
  // Later entries of one request sort first, like everything else.
  for (const [i, entry] of entries.entries()) {
    const id = `${countdown(now)}-${String(999 - i).padStart(3, '0')}-${randomBytes(4).toString('hex')}`;
    const saved: ActivityEntry = { id, at: now.toISOString(), who, ...entry };
    const save = () => s.store.put('activity', id, saved, null);
    await save()
      .catch(save)
      .catch((error) => s.log(error));
  }
}

async function removeOld(s: Services) {
  const limit = new Date(s.now());
  limit.setUTCMonth(limit.getUTCMonth() - KEEP_MONTHS);
  const old = await s.store.page('activity', countdown(limit), PAGE);
  await Promise.all(old.map((x) => s.store.remove('activity', x.id)));
}

export async function list(
  s: Services,
  filter: { officer?: string; night?: string; after?: string },
): Promise<ActivityView> {
  if (!filter.after) await removeOld(s).catch((error) => s.log(error));
  const entries: ActivityEntry[] = [];
  let after = filter.after ?? '';
  const size = filter.officer || filter.night ? LOOK_THROUGH : PAGE;
  const rows = await s.store.page<ActivityEntry>('activity', after, size);
  for (const { id, value } of rows) {
    after = id;
    if (filter.officer && value.who.id !== filter.officer) continue;
    if (filter.night && value.night?.id !== filter.night) continue;
    entries.push(value);
    if (entries.length === PAGE) break;
  }
  const atEnd = rows.length < size && after === (rows.at(-1)?.id ?? after);
  return { entries, after: atEnd ? null : after };
}
