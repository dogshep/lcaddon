import type { Matches } from './matching.ts';
import type { Night, Pair, Rosters, Sheet, Signup, Targets } from './types.ts';

export interface Flag {
  id: string;
  name: string;
  kind: 'new' | 'cancelled' | 'changed';
}

/** Everything the raid night page needs. */
export interface NightView {
  night: Night;
  nightVersion: string;
  signups: Signup[];
  signupsRefreshedAt: string | null;
  signupsError: string | null;
  sheets: Sheet[];
  rosters: Rosters;
  rostersVersion: string | null;
  /** People on a roster who are no longer signed up. */
  gone: Signup[];
  /** What changed in Raid-Helper since the rosters were locked. */
  flags: Flag[];
  matches: Matches;
  importantItems: string[];
  /** Only sent to officers. */
  officer: { pairs: Pair[]; settingsVersion: string } | null;
}

export interface NightSummary {
  id: string;
  title: string;
  startTime: string;
  status: Night['status'];
}

export interface SettingsView {
  version: string;
  importantItems: string[];
  pairs: Pair[];
  targets: Record<string, Targets>;
}
