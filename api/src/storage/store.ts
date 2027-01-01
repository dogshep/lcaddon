/** A saved record and the version it had when it was read. */
export interface Stored<T> {
  value: T;
  version: string;
}

export class VersionConflict extends Error {}

export type Kind =
  | 'night'
  | 'signups'
  | 'rosters'
  | 'tab'
  | 'notes'
  | 'roster-post'
  | 'sheet'
  | 'assignments'
  | 'jobs'
  | 'matches'
  | 'characters'
  | 'discord-links'
  | 'backups'
  | 'anchors'
  | 'unlisted'
  | 'reminder'
  | 'loot'
  | 'vods'
  | 'excuses'
  | 'items'
  | 'logs'
  | 'found'
  | 'settings'
  | 'saves'
  | 'posting'
  | 'new-sheet'
  | 'schedule'
  | 'officers'
  | 'reviewers'
  | 'shared-link'
  | 'trophies'
  | 'activity';

export interface Store {
  get<T>(kind: Kind, id: string): Promise<Stored<T> | null>;
  list<T>(kind: Kind): Promise<{ id: string; value: T }[]>;
  /** Up to `limit` records whose id comes after `after`, sorted by id. */
  page<T>(kind: Kind, after: string, limit: number): Promise<{ id: string; value: T }[]>;
  /** `version` is the one the change was based on, or null for a new record. */
  put<T>(kind: Kind, id: string, value: T, version: string | null): Promise<string>;
  remove(kind: Kind, id: string): Promise<void>;
}

/** Reads, changes and saves a record, and tries again if someone else saved in between. */
export async function update<T>(
  store: Store,
  kind: Kind,
  id: string,
  empty: T,
  change: (value: T) => T,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const current = await store.get<T>(kind, id);
    const next = change(current?.value ?? empty);
    try {
      await store.put(kind, id, next, current?.version ?? null);
      return next;
    } catch (error) {
      if (!(error instanceof VersionConflict) || attempt >= 4) throw error;
    }
  }
}
