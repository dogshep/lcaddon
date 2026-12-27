import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { easternDate, type GuildLink, type Pair, type Range, type Who } from '@raid/shared';
import { type Store, update, VersionConflict } from '../storage/store.ts';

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
  /** Hash of the shared officer key, if officers ever replaced the first one. */
  officerHash: string | null;
  /** Set once the shared link is turned off, with the hash of Azure's key at that time. */
  sharedOff?: { azureHash: string | null };
  /** Mixed into player ids so they cannot be traced back to a Discord user. */
  salt: string;
  importantItems: string[];
  pairs: Pair[];
  /** The Google Sheet that raid nights are written to. */
  spreadsheetId?: string | null;
  /** Changed tank, healer and buff targets, by raid type. */
  targets: Record<string, { tanks: Range; healers: Range; buffs: string[] }>;
  /** The guild's links on the home page. */
  links?: GuildLink[];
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

export interface Officer {
  id: string;
  name: string;
  keyHash: string;
  createdAt: string;
  /** Eastern date. */
  lastUsed: string | null;
}

/** Everyone who uses the shared link looks the same. */
export const SHARED: Who = { id: 'shared', name: 'Shared link' };

export const loadOfficers = async (store: Store) =>
  (await store.get<Officer[]>('officers', 'guild'))?.value ?? [];

export const matches = (wantedHash: string, key: string | null) =>
  key !== null && timingSafeEqual(Buffer.from(hash(key)), Buffer.from(wantedHash));

/**
 * What the shared link's key must match, or null while it is off. `firstKey` comes from Azure's
 * settings. Once the shared link is off, only a new value there works, as a way back in.
 */
export function sharedHash(settings: Settings, firstKey: string | undefined): string | null {
  if (settings.officerHash) return settings.officerHash;
  if (!firstKey || hash(firstKey) === settings.sharedOff?.azureHash) return null;
  return hash(firstKey);
}

/** Whose key this is, or null if it is not an officer's. */
export async function whoIs(
  store: Store,
  firstKey: string | undefined,
  key: string | null,
  now: Date,
): Promise<Who | null> {
  if (!key) return null;
  const [officers, settings] = await Promise.all([loadOfficers(store), loadSettings(store)]);
  const officer = officers.find((x) => matches(x.keyHash, key));
  if (officer) {
    const today = easternDate(now.toISOString());
    if (officer.lastUsed !== today) {
      await update<Officer[]>(
        store,
        'officers',
        'guild',
        [],
        (all) => all.map((x) => (x.id === officer.id ? { ...x, lastUsed: today } : x)),
        // Only a note for the officer list, so it must not keep anyone out.
      ).catch(() => {});
    }
    return { id: officer.id, name: officer.name };
  }
  const shared = sharedHash(settings.value, firstKey);
  return shared && matches(shared, key) ? SHARED : null;
}

/** People added by hand get the same id every time, so matches and weekly saves carry over. */
export const manualId = (salt: string, name: string) =>
  `m${createHmac('sha256', salt).update(`by hand/${name.trim().toLowerCase()}`).digest('hex').slice(0, 15)}`;

/** Turns a Discord user ID into a one-way code. The ID itself is never saved. */
export const playerId = (salt: string, discordId: string) =>
  createHmac('sha256', salt).update(discordId).digest('hex').slice(0, 16);
