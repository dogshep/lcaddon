import { odata, RestError, TableClient } from '@azure/data-tables';
import { type Kind, type Store, type Stored, VersionConflict } from './store.ts';

/** Azure limits one text field to 32K characters, so longer records use several fields. */
const PIECE = 30_000;

const pack = (value: unknown) => {
  const json = JSON.stringify(value);
  const fields: Record<string, string | number> = { pieces: Math.ceil(json.length / PIECE) };
  for (let i = 0; i * PIECE < json.length; i++) {
    fields[`p${i}`] = json.slice(i * PIECE, (i + 1) * PIECE);
  }
  return fields;
};

const unpack = <T>(entity: Record<string, unknown>): T =>
  JSON.parse(
    Array.from({ length: Number(entity.pieces) }, (_, i) => String(entity[`p${i}`])).join(''),
  ) as T;

const status = (error: unknown) => (error instanceof RestError ? error.statusCode : undefined);

export class AzureStore implements Store {
  private ready: Promise<void> | null = null;

  constructor(private readonly table: TableClient) {}

  static connect(connection: string, name = 'raidplanner') {
    const allowInsecureConnection = connection.includes('http://');
    return new AzureStore(
      TableClient.fromConnectionString(connection, name, { allowInsecureConnection }),
    );
  }

  private open() {
    this.ready ??= this.table.createTable().catch((error) => {
      this.ready = null;
      throw error;
    });
    return this.ready;
  }

  async get<T>(kind: Kind, id: string): Promise<Stored<T> | null> {
    await this.open();
    try {
      const entity = await this.table.getEntity(kind, id);
      return { value: unpack<T>(entity), version: entity.etag };
    } catch (error) {
      if (status(error) === 404) return null;
      throw error;
    }
  }

  async list<T>(kind: Kind) {
    await this.open();
    const rows: { id: string; value: T }[] = [];
    const filter = odata`PartitionKey eq ${kind}`;
    for await (const entity of this.table.listEntities({ queryOptions: { filter } })) {
      rows.push({ id: String(entity.rowKey), value: unpack<T>(entity) });
    }
    return rows;
  }

  /** Azure returns records sorted by id. */
  async page<T>(kind: Kind, after: string, limit: number) {
    await this.open();
    const rows: { id: string; value: T }[] = [];
    const filter = odata`PartitionKey eq ${kind} and RowKey gt ${after}`;
    const pages = this.table
      .listEntities({ queryOptions: { filter } })
      .byPage({ maxPageSize: limit });
    for await (const page of pages) {
      for (const entity of page) rows.push({ id: String(entity.rowKey), value: unpack<T>(entity) });
      if (rows.length >= limit) break;
    }
    return rows.slice(0, limit);
  }

  async put<T>(kind: Kind, id: string, value: T, version: string | null): Promise<string> {
    await this.open();
    const entity = { partitionKey: kind, rowKey: id, ...pack(value) };
    try {
      const saved = version
        ? await this.table.updateEntity(entity, 'Replace', { etag: version })
        : await this.table.createEntity(entity);
      return saved.etag ?? '';
    } catch (error) {
      if (status(error) === 412 || status(error) === 409 || (version && status(error) === 404)) {
        throw new VersionConflict();
      }
      throw error;
    }
  }

  async remove(kind: Kind, id: string) {
    await this.open();
    try {
      await this.table.deleteEntity(kind, id);
    } catch (error) {
      if (status(error) !== 404) throw error;
    }
  }
}
