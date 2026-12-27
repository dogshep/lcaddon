import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { AzureStore } from '../src/storage/azure.ts';
import { VersionConflict } from '../src/storage/store.ts';

const PORT = 10102;
// Azurite's published test account. It is not a secret.
const KEY =
  'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==';
const CONNECTION = `DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=${KEY};TableEndpoint=http://127.0.0.1:${PORT}/devstoreaccount1;`;

let emulator: ChildProcess;
let folder: string;

const answers = () =>
  new Promise<boolean>((done) => {
    const socket = connect(PORT, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      done(true);
    });
    socket.once('error', () => done(false));
  });

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'azurite-'));
  emulator = spawn(
    join(import.meta.dirname, '../../node_modules/.bin/azurite-table'),
    ['--silent', '--location', folder, '--tablePort', String(PORT), '--skipApiVersionCheck'],
    { stdio: 'ignore' },
  );
  while (!(await answers())) await new Promise((r) => setTimeout(r, 100));
}, 30_000);

afterAll(() => {
  emulator.kill();
  rmSync(folder, { recursive: true, force: true });
});

it('saves, lists and protects records in Azure Table Storage', async () => {
  const store = AzureStore.connect(CONNECTION, 'test');
  expect(await store.get('night', 'a')).toBeNull();

  // Long enough to need several fields, with characters that take more than one byte.
  const big = { text: 'raid é 🐉 '.repeat(8_000) };
  const first = await store.put('night', 'a', big, null);
  expect((await store.get('night', 'a'))?.value).toEqual(big);
  await expect(store.put('night', 'a', { text: 'again' }, null)).rejects.toThrow(VersionConflict);

  const second = await store.put('night', 'a', { text: 'short' }, first);
  await expect(store.put('night', 'a', { text: 'late' }, first)).rejects.toThrow(VersionConflict);
  expect(await store.get('night', 'a')).toEqual({ value: { text: 'short' }, version: second });

  await store.put('sheet', 'b', { text: 'other kind' }, null);
  expect(await store.list('night')).toEqual([{ id: 'a', value: { text: 'short' } }]);

  for (const id of ['3', '1', '4', '2']) await store.put('activity', id, { id }, null);
  expect((await store.page('activity', '', 3)).map((x) => x.id)).toEqual(['1', '2', '3']);
  expect((await store.page('activity', '3', 3)).map((x) => x.id)).toEqual(['4']);

  await store.remove('night', 'a');
  await store.remove('night', 'a');
  expect(await store.get('night', 'a')).toBeNull();
});
