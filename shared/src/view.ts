import type { Excuses } from './attendance.ts';
import type { Backups, SignedUpAs } from './backups.ts';
import type { CharacterNames } from './characters.ts';
import type { GuildLink } from './home.ts';
import type { Job, JobsBefore, SavedJobs } from './jobs/jobs.ts';
import type { Items, NightLoot } from './loot/loot.ts';
import type { Matches } from './matching.ts';
import type { MissingView } from './regulars.ts';
import type { TenManView } from './ten-man.ts';
import type { Night, Pair, Raid, Rosters, SaveEntry, Sheet, Signup, Targets } from './types.ts';
import type { Vod } from './vods.ts';

export interface Flag {
  id: string;
  name: string;
  kind: 'new' | 'cancelled' | 'changed';
}

/** Another separate night this week for the same raid, as it matters to one person. */
export interface OtherNight {
  id: string;
  startTime: string;
  typeId: string;
  /** This character is in its saved rosters. Otherwise the person signed up for it. */
  placed: boolean;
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
  /** People who only filled in, once the night is finished. Like `night.raided`, only for officers. */
  filledIn?: Signup[];
  /** What changed in Raid-Helper since the rosters were locked. */
  flags: Flag[];
  matches: Matches;
  /** In-game names officers entered for people on this night. */
  characters: CharacterNames;
  /** Full names from earlier loot and reserves, for armory links only. */
  seen: CharacterNames;
  /** Where people already raided this week, from other nights. */
  saves: SaveEntry[];
  importantItems: string[];
  /** Who won what, or null if nobody has entered it yet. An empty list means there was none. */
  loot: NightLoot | null;
  /** Names and icons of that loot. */
  items: Items;
  /** Saved boss jobs by raid. Raids whose jobs are off are left out. */
  jobs: Record<string, SavedJobs>;
  /** The jobs could not be read. The rosters still can. */
  jobsFailed: boolean;
  /** Only sent to officers. */
  officer: {
    pairs: Pair[];
    settingsVersion: string;
    /** What officers wrote about people, by person. */
    notes: Record<string, string>;
    /** Tank and healer specs people on this night can also play. */
    backups: Backups;
    /** People on this night whom splits spread evenly. */
    anchors: string[];
    /** What people signed up as whose class or spec an officer changed for tonight. */
    signedUpAs: Record<string, SignedUpAs>;
    /** Earlier nights this week that this one continues and that are not finished. */
    unfinished: NightSummary[];
    /** Where else people on this night can raid this week, by person. */
    otherNights: Record<string, OtherNight[]>;
    /** Whether an earlier night has rosters to compare with. */
    hasEarlier: boolean;
    /** The guild's Google Sheet, or null while it is not set up. */
    google: { link: string; writtenAt: string | null; error: string | null } | null;
    discordPost: RosterPostState;
    /** Who usually raids and has not answered, or null once the night is finished. */
    missing: MissingView | null;
    /** People on this night who got no 10-player spot last week, so splits put them first. */
    missedLastWeek: string[];
    /** Who has no 10-player spot this week. Only on an unfinished 10-player night. */
    tenMan: TenManView | null;
    /** The usual jobs of each raid tonight whose jobs are on, by raid. */
    jobLists: Record<string, Job[]>;
    /** Who had each job in the same raid's last night, by raid. */
    jobsBefore: Record<string, JobsBefore>;
    /** Recordings of this night on YouTube. */
    vods: Vod[];
    /** Who is excused from this night, by person. */
    excuses: Excuses;
  } | null;
  /** Only sent to reviewers, along with `night.raided` and `filledIn`. */
  reviewer?: { vods: Vod[] };
}

export interface RosterPostState {
  /** Whether the Discord webhook is saved in Azure. */
  ready: boolean;
  /** The post made earlier. `changed` means the rosters are no longer what it says. */
  sent: { at: string; link: string; changed: boolean } | null;
}

/** What an officer needs to know before switching a night's loot rule. */
export interface LootRuleOptions {
  /** `other` was not posted by the planner, and `unread` could not be read just now. */
  signup: 'none' | 'planner' | 'other' | 'unread';
  /** Raid-Helper can make this night a sheet. */
  canMakeSheet: boolean;
  /** Other nights that week with a sheet for the same raid. */
  nights: NightSummary[];
}

export interface NightSummary {
  id: string;
  title: string;
  startTime: string;
  status: Night['status'];
  raids: Pick<Raid, 'typeId' | 'sheetId'>[];
  lootOnly?: true;
}

export interface SettingsView {
  version: string;
  importantItems: string[];
  pairs: Pair[];
  targets: Record<string, Targets>;
  /** Shown on the home page, in this order. */
  links: GuildLink[];
  /** Whether the Raid-Helper key is saved in Azure. The key itself is never sent. */
  hasRaidHelperKey: boolean;
  /** Whether the webhook for posting rosters is saved in Azure. It is never sent either. */
  hasDiscordWebhook: boolean;
  /** Where new signups are posted, once an officer has set it up. */
  discord: { channelLink: string } | null;
  /** Whether the Discord bot's key is saved in Azure. It is never sent either. */
  hasDiscordBot: boolean;
  /** The Sunday reminder, once an officer has chosen its role. */
  reminder: { roleId: string; roleName: string; on: boolean } | null;
  /** `email` is null until the Google key is saved in Azure. */
  google: { email: string | null; link: string | null };
}

export interface ReminderRoles {
  roles: { id: string; name: string }[];
}

/** For officers: who would get the Sunday reminder now. */
export interface ReminderPreview {
  /** The coming Tuesday's and Thursday's signups that were read. */
  nights: string[];
  people: { name: string; nights: string[] }[];
}
