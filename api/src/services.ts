import { loadSettings } from './auth/officer.ts';
import type { GoogleSheets } from './google-sheet.ts';
import type { Fetcher } from './imports/fetch.ts';
import type { WarcraftLogs } from './imports/warcraft-logs.ts';
import type { DiscordBot } from './setup/discord-bot.ts';
import type { DiscordWebhook } from './setup/discord-webhook.ts';
import type { RaidHelper } from './setup/raid-helper-api.ts';
import type { IconReader } from './setup/roster-picture.ts';
import type { Store } from './storage/store.ts';

export interface Services {
  store: Store;
  get: Fetcher;
  /** Null until the Raid-Helper key is saved in Azure. */
  raidHelper: RaidHelper | null;
  /** Null until the webhook for posting rosters is saved in Azure. */
  discord: DiscordWebhook | null;
  /** Null until the Discord bot's key is saved in Azure. */
  discordBot: DiscordBot | null;
  /** The spec icons for the roster picture. */
  icons: IconReader;
  google: GoogleSheets | null;
  /** Null until the Warcraft Logs key is saved in Azure. */
  warcraftLogs: WarcraftLogs | null;
  /** Lets the automatic check run, and nothing else. */
  scheduleKey: string | undefined;
  now: () => Date;
  firstOfficerKey: string | undefined;
  log: (error: unknown) => void;
}

/** One officer's request, or one automatic check. */
export interface Job extends Services {
  /** Notes a finished change for the activity log. The text continues the officer's name. */
  did: (text: string, night?: { id: string; title: string }) => void;
}

export const settingsOf = async (s: Services) => (await loadSettings(s.store)).value;
