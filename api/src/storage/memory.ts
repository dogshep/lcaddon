import { type Kind, type Store, type Stored, VersionConflict } from './store.ts';

/** Keeps records in memory, for tests and local work. */
export class MemoryStore implements Store {
  private readonly records = new Map<string, { kind: Kind; id: string; json: string; v: number }>();

  async get<T>(kind: Kind, id: string): Promise<Stored<T> | null> {
    const record = this.records.get(`${kind}/${id}`);
    return record ? { value: JSON.parse(record.json) as T, version: String(record.v) } : null;
  }

  async list<T>(kind: Kind) {
    return [...this.records.values()]
      .filter((r) => r.kind === kind)
      .map((r) => ({ id: r.id, value: JSON.parse(r.json) as T }));
  }

  async page<T>(kind: Kind, after: string, limit: number) {
    return (await this.list<T>(kind))
      .filter((r) => r.id > after)
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .slice(0, limit);
  }

  async put<T>(kind: Kind, id: string, value: T, version: string | null): Promise<string> {
    const key = `${kind}/${id}`;
    const current = this.records.get(key);
    if ((current ? String(current.v) : null) !== version) throw new VersionConflict();
    const v = (current?.v ?? 0) + 1;
    this.records.set(key, { kind, id, json: JSON.stringify(value), v });
    return String(v);
  }

  async remove(kind: Kind, id: string) {
    this.records.delete(`${kind}/${id}`);
  }
}
