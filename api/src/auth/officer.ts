import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Pair, Range } from '@raid/shared';
import { type Store, VersionConflict } from '../storage/store.ts';

/** Where and how new signups are posted. */
export interface DiscordSetup {
  serverId: string;
  channelId: string;
  templateId: string;
  leaderId: string;
  /** This site's own address, for the links in Discord. */
  siteUrl: string;
}

export interface Settings {
  /** Hash of the officer key. Empty until officers replace the first one. */
  officerHash: string | null;
  /** Mixed into player ids so they cannot be traced back to a Discord user. */
  salt: string;
  importantItems: string[];
  pairs: Pair[];
  /** The Google Sheet that raid nights are written to. */
  spreadsheetId?: string | null;
  /** Changed tank, healer and buff targets, by raid type. */
  targets: Record<string, { tanks: Range; healers: Range; buffs: string[] }>;
  discord?: DiscordSetup;
}

export const hash = (text: string) => createHash('sha256').update(text).digest('hex');
export const newKey = () => randomBytes(24).toString('base64url');

export async function loadSettings(store: Store): Promise<{ value: Settings; version: string }> {
  const saved = await store.get<Settings>('settings', 'guild');
  if (saved) return saved;
  const fresh: Settings = {
    officerHash: null,
    salt: randomBytes(24).toString('base64url'),
    importantItems: [],
    pairs: [],
    targets: {},
  };
  try {
    return { value: fresh, version: await store.put('settings', 'guild', fresh, null) };
  } catch (error) {
    if (error instanceof VersionConflict) return loadSettings(store);
    throw error;
  }
}

/** `firstKey` comes from Azure's settings and stops working once officers replace the link. */
export function isOfficer(settings: Settings, firstKey: string | undefined, key: string | null) {
  const wanted = settings.officerHash ?? (firstKey ? hash(firstKey) : null);
  return wanted !== null && matches(wanted, key);
}

export const matches = (wantedHash: string, key: string | null) =>
  key !== null && timingSafeEqual(Buffer.from(hash(key)), Buffer.from(wantedHash));

/** People added by hand get the same id every time, so matches and weekly saves carry over. */
export const manualId = (salt: string, name: string) =>
  `m${createHmac('sha256', salt).update(`by hand/${name.trim().toLowerCase()}`).digest('hex').slice(0, 15)}`;

/** Turns a Discord user ID into a one-way code. The ID itself is never saved. */
export const playerId = (salt: string, discordId: string) =>
  createHmac('sha256', salt).update(discordId).digest('hex').slice(0, 16);
