import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { changesFor, gameVersions, tocField, upload } from './upload-addon.ts';

const changelog = readFileSync('addon/CHANGELOG.md', 'utf8');
const real = readFileSync('addon/LastCallRaids/LastCallRaids.toc', 'utf8');
const toc = (version: string) =>
  `## Interface: 16001, 16002\n## Version: ${version}\n## X-Curse-Project-ID: 42\n`;
const versions = [
  { id: 1, gameVersionTypeID: 517, name: '1.60.1' },
  { id: 2, gameVersionTypeID: 88568, name: '1.60.1' },
];

function pretend(sentStatus = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const call = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return url.endsWith('/versions')
      ? Response.json(versions)
      : new Response('{"id":7}', { status: sentStatus });
  }) as typeof fetch;
  return { calls, call };
}
const send = (version: string, call: typeof fetch) =>
  upload(
    { toc: toc(version), changelog: `## ${version}\n\n- New.\n`, token: 't', zip: new Blob(['z']) },
    call,
  );

test('the addon has a note for its version, and game versions CurseForge can read', () => {
  expect(changesFor(tocField(real, 'Version') ?? '', changelog)).not.toContain('##');
  expect(gameVersions(real)[0]).toMatch(/^1\.60\.\d+$/);
});

test('a version without a note is refused', () => {
  expect(() => changesFor('9.9.9', changelog)).toThrow('Add a part for 9.9.9');
});

test('sends the zip as a beta for the WoW Forever version', async () => {
  const { calls, call } = pretend();
  expect(await send('0.4.0', call)).toBe('Uploaded version 0.4.0.');
  expect(calls[1]?.url).toBe('https://wow.curseforge.com/api/projects/42/upload-file');
  const form = calls[1]?.init?.body as FormData;
  expect(JSON.parse(String(form.get('metadata')))).toMatchObject({
    changelog: '- New.',
    gameVersions: [2],
    releaseType: 'beta',
  });
  expect((form.get('file') as File).name).toBe('LastCallRaids-0.4.0.zip');
});

test('1.0 and later are full releases', async () => {
  const { calls, call } = pretend();
  await send('1.0.0', call);
  const form = calls[1]?.init?.body as FormData;
  expect(JSON.parse(String(form.get('metadata'))).releaseType).toBe('release');
});

test('says why when CurseForge refuses the file', async () => {
  await expect(send('0.4.0', pretend(403).call)).rejects.toThrow(
    'CurseForge refused the file (403)',
  );
});
