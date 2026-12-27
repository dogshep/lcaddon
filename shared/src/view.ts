import type { Matches } from './matching.ts';
import type { Night, Pair, Raid, Rosters, SaveEntry, Sheet, Signup, Targets } from './types.ts';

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
  /** Where people already raided this week, from other nights. */
  saves: SaveEntry[];
  importantItems: string[];
  /** Only sent to officers. */
  officer: {
    pairs: Pair[];
    settingsVersion: string;
    /** What officers wrote about people, by person. */
    notes: Record<string, string>;
    /** Earlier nights this week that share a raid with this one and are not finished. */
    unfinished: NightSummary[];
    /** The guild's Google Sheet, or null while it is not set up. */
    google: { link: string; writtenAt: string | null; error: string | null } | null;
  } | null;
}

export interface NightSummary {
  id: string;
  title: string;
  startTime: string;
  status: Night['status'];
  raids: Pick<Raid, 'typeId' | 'sheetId'>[];
}

export interface SettingsView {
  version: string;
  importantItems: string[];
  pairs: Pair[];
  targets: Record<string, Targets>;
  /** Whether the Raid-Helper key is saved in Azure. The key itself is never sent. */
  hasRaidHelperKey: boolean;
  /** Where new signups are posted, once an officer has set it up. */
  discord: { channelLink: string } | null;
  /** `email` is null until the Google key is saved in Azure. */
  google: { email: string | null; link: string | null };
}
