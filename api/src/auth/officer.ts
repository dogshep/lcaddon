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
  reminder?: { roleId: string; roleName: string; on: boolean };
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

/**
 * Reviewers are saved apart from officers, not marked on the officer list. After a rollback, older
 * code would not know the mark and would treat their links as officer links.
 */
export type LinkList = 'officers' | 'reviewers';

export const loadLinks = async (store: Store, list: LinkList) =>
  (await store.get<Officer[]>(list, 'guild'))?.value ?? [];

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

export interface Caller {
  who: Who;
  /** This link has not been used before today, in Eastern time. */
  firstToday: boolean;
}

/** Notes the day a link is used. True only for the one request that changes it. */
async function noteUse(
  store: Store,
  kind: LinkList | 'shared-link',
  today: string,
  lastUsed: (saved: Officer[]) => string | null | undefined,
  mark: (saved: Officer[]) => Officer[],
): Promise<boolean> {
  let first = false;
  try {
    const saved = (await store.get<Officer[]>(kind, 'guild'))?.value ?? [];
    if (lastUsed(saved) === today) return false;
    await update<Officer[]>(store, kind, 'guild', [], (all) => {
      // Asked again here, because another request may have saved it in the meantime.
      first = lastUsed(all) !== today;
      return mark(all);
    });
  } catch {
    // Only a note, so it must not keep anyone out.
    return false;
  }
  return first;
}

async function onList(
  store: Store,
  list: LinkList,
  key: string,
  today: string,
): Promise<Caller | null> {
  const found = (await loadLinks(store, list)).find((x) => matches(x.keyHash, key));
  if (!found) return null;
  const firstToday = await noteUse(
    store,
    list,
    today,
    (all) => all.find((x) => x.id === found.id)?.lastUsed,
    (all) => all.map((x) => (x.id === found.id ? { ...x, lastUsed: today } : x)),
  );
  return { who: { id: found.id, name: found.name }, firstToday };
}

/** Whose key this is, or null if it is not an officer's. */
export async function whoIs(
  store: Store,
  firstKey: string | undefined,
  key: string | null,
  now: Date,
): Promise<Caller | null> {
  if (!key) return null;
  const today = easternDate(now.toISOString());
  const [officer, settings] = await Promise.all([
    onList(store, 'officers', key, today),
    loadSettings(store),
  ]);
  if (officer) return officer;
  const shared = sharedHash(settings.value, firstKey);
  if (!shared || !matches(shared, key)) return null;
  // The shared link is on no list, so its day is kept as a list of one.
  const firstToday = await noteUse(
    store,
    'shared-link',
    today,
    (all) => all[0]?.lastUsed,
    () => [{ ...SHARED, keyHash: '', createdAt: '', lastUsed: today }],
  );
  return { who: SHARED, firstToday };
}

/** Whose key this is, if it is a reviewer's. A reviewer is never an officer. */
export const reviewerWith = async (store: Store, key: string | null, now: Date) =>
  key ? onList(store, 'reviewers', key, easternDate(now.toISOString())) : null;

/** People added by hand get the same id every time, so matches and weekly saves carry over. */
export const manualId = (salt: string, name: string) =>
  `m${createHmac('sha256', salt).update(`by hand/${name.trim().toLowerCase()}`).digest('hex').slice(0, 15)}`;

/** Turns a Discord user ID into a one-way code. The ID itself is never saved. */
export const playerId = (salt: string, discordId: string) =>
  createHmac('sha256', salt).update(discordId).digest('hex').slice(0, 16);
