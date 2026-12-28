// Puts the addon on CurseForge. Runs only when someone starts Addon release on GitHub.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = 'https://wow.curseforge.com/api';
// CurseForge's own number for the WoW Forever list of game versions.
const FOREVER = 88568;

export const tocField = (toc: string, name: string) =>
  new RegExp(`^## ${name}: *(.*?) *$`, 'm').exec(toc)?.[1];

// 16001 in the .toc is game version 1.60.1.
export const gameVersions = (toc: string) =>
  (tocField(toc, 'Interface') ?? '')
    .split(',')
    .map(Number)
    .map((n) => `${Math.floor(n / 10000)}.${Math.floor(n / 100) % 100}.${n % 100}`);

export function changesFor(version: string, changelog: string) {
  const part = changelog.split(/^## /m).find((p) => p.split('\n')[0]?.trim() === version);
  const changes = part?.split('\n').slice(1).join('\n').trim();
  if (!changes) throw new Error(`Add a part for ${version} to addon/CHANGELOG.md.`);
  return changes;
}

type Upload = { toc: string; changelog: string; token: string; zip: Blob };

export async function upload({ toc, changelog, token, zip }: Upload, call = fetch) {
  const project = tocField(toc, 'X-Curse-Project-ID');
  const version = tocField(toc, 'Version') ?? '';
  const changes = changesFor(version, changelog);
  const headers = { 'X-Api-Token': token };

  const listed = await call(`${SITE}/game/wow/versions`, { headers });
  if (!listed.ok) throw new Error(`CurseForge did not list its game versions (${listed.status}).`);
  const known = (await listed.json()) as { id: number; gameVersionTypeID: number; name: string }[];
  const wanted = gameVersions(toc);
  const ids = known
    .filter((v) => v.gameVersionTypeID === FOREVER && wanted.includes(v.name))
    .map((v) => v.id);
  if (!ids.length) throw new Error(`CurseForge does not know game version ${wanted.join(' or ')}.`);

  const form = new FormData();
  form.set(
    'metadata',
    JSON.stringify({
      displayName: `Last Call Raids ${version}`,
      changelog: changes,
      changelogType: 'markdown',
      gameVersions: ids,
      // The CurseForge app only offers files marked "release", which waits for 1.0.
      releaseType: version.startsWith('0.') ? 'beta' : 'release',
    }),
  );
  form.set('file', zip, `LastCallRaids-${version}.zip`);
  const sent = await call(`${SITE}/projects/${project}/upload-file`, {
    method: 'POST',
    headers,
    body: form,
  });
  if (!sent.ok)
    throw new Error(`CurseForge refused the file (${sent.status}): ${await sent.text()}`);
  return `Uploaded version ${version}.`;
}

async function main() {
  const toc = readFileSync('addon/LastCallRaids/LastCallRaids.toc', 'utf8');
  const token = process.env.CURSEFORGE_TOKEN;
  if (!token || !tocField(toc, 'X-Curse-Project-ID')) {
    throw new Error('CurseForge is not set up yet, see docs/curseforge.md.');
  }
  const zip = join(mkdtempSync(join(tmpdir(), 'addon-')), 'addon.zip');
  execFileSync('zip', ['-rqX', zip, 'LastCallRaids'], { cwd: 'addon' });
  const changelog = readFileSync('addon/CHANGELOG.md', 'utf8');
  return upload({ toc, changelog, token, zip: new Blob([readFileSync(zip)]) });
}

if (import.meta.main) console.log(await main());
