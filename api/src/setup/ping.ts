import { isQuietTime } from '@raid/shared';
import type { Services } from '../services.ts';
import { update } from '../storage/store.ts';

/** The server has many people in it, so one ping must cover whatever posts around the same time. */
const QUIET_MS = 24 * 60 * 60_000;

interface Pinged {
  /** When the role was last pinged, or empty. */
  at: string;
}
const NEVER: Pinged = { at: '' };

export interface Ping {
  /** What to tell Raid-Helper. Call only right before posting. */
  claim: () => Promise<string>;
  /** Gives the ping back if nothing was posted. */
  release: () => Promise<void>;
}

export function pingFor(s: Services, role: string): Ping {
  let mine = '';
  return {
    claim: async () => {
      const now = s.now();
      // Skipped, not held. It also leaves the next daytime ping free.
      if (isQuietTime(now.toISOString())) return 'none';
      // Saved before posting, so two posts at the same moment cannot both ping.
      await update<Pinged>(s.store, 'schedule', 'pinged', NEVER, (last) => {
        const recent = last.at && now.getTime() - new Date(last.at).getTime() < QUIET_MS;
        mine = recent ? '' : now.toISOString();
        return recent ? last : { at: mine };
      });
      // "none" also stops a mention that Raid-Helper's own settings would add.
      return mine ? role : 'none';
    },
    release: async () => {
      if (!mine) return;
      await update<Pinged>(s.store, 'schedule', 'pinged', NEVER, (last) =>
        last.at === mine ? NEVER : last,
      );
    },
  };
}
