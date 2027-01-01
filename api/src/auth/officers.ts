import { randomBytes } from 'node:crypto';
import type { OfficersView, Who } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import type { Job } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import {
  hash,
  type LinkList,
  loadLinks,
  loadSettings,
  newKey,
  type Officer,
  SHARED,
  sharedHash,
} from './officer.ts';

const MAX_LINKS = 50;
/** These would make an entry look like it came from someone else. */
const TAKEN = ['shared link', 'weekly schedule'];

const NameShape = z.object({ name: z.string().trim().min(1).max(40) });

/** What each list is called in messages and in the activity log. */
const ROLE = { officers: 'officer', reviewers: 'reviewer' } as const;

const change = (s: Job, list: LinkList, edit: (all: Officer[]) => Officer[]) =>
  update<Officer[]>(s.store, list, 'guild', [], edit);

const find = (all: Officer[], id: string, list: LinkList) => {
  const found = all.find((x) => x.id === id);
  if (!found) throw new UserError(404, `That ${ROLE[list]} is not on the list`);
  return found;
};

const shown = (all: Officer[]) =>
  all
    .map(({ id, name, createdAt, lastUsed }) => ({ id, name, createdAt, lastUsed }))
    .sort((a, b) => a.name.localeCompare(b.name));

export async function view(s: Job, you: Who): Promise<OfficersView> {
  const [officers, reviewers, settings] = await Promise.all([
    loadLinks(s.store, 'officers'),
    loadLinks(s.store, 'reviewers'),
    loadSettings(s.store),
  ]);
  return {
    you: you.id,
    officers: shown(officers),
    reviewers: shown(reviewers),
    sharedLink: sharedHash(settings.value, s.firstOfficerKey) !== null,
  };
}

/** The key is sent back once and only its hash is kept. */
export async function add(s: Job, list: LinkList, body: unknown): Promise<{ key: string }> {
  const { name } = check(NameShape, body);
  const key = newKey();
  const added: Officer = {
    id: randomBytes(8).toString('hex'),
    name,
    keyHash: hash(key),
    createdAt: s.now().toISOString(),
    lastUsed: null,
  };
  const lower = name.toLowerCase();
  if (TAKEN.includes(lower)) throw new UserError(400, 'Choose another name');
  const taken = (all: Officer[]) => {
    if (all.some((x) => x.name.toLowerCase() === lower)) {
      throw new UserError(
        400,
        `${name} already has a link. Choose another name, or replace that link in Settings`,
      );
    }
  };
  // One name in the activity log must mean one person.
  taken(await loadLinks(s.store, list === 'officers' ? 'reviewers' : 'officers'));
  await change(s, list, (all) => {
    taken(all);
    if (all.length >= MAX_LINKS) {
      throw new UserError(400, `There can be up to ${MAX_LINKS} ${ROLE[list]}s`);
    }
    return [...all, added];
  });
  s.did(`made ${list === 'officers' ? 'an officer' : 'a reviewer'} link for ${name}`);
  return { key };
}

export async function replace(s: Job, list: LinkList, id: string): Promise<{ key: string }> {
  const key = newKey();
  const saved = await change(s, list, (all) => {
    find(all, id, list);
    return all.map((x) => (x.id === id ? { ...x, keyHash: hash(key), lastUsed: null } : x));
  });
  s.did(`replaced the ${ROLE[list]} link of ${find(saved, id, list).name}`);
  return { key };
}

export async function remove(s: Job, list: LinkList, id: string) {
  let name = '';
  await change(s, list, (all) => {
    name = find(all, id, list).name;
    if (list === 'officers' && all.length === 1) {
      throw new UserError(400, 'This is the only officer. Add another one first');
    }
    return all.filter((x) => x.id !== id);
  });
  s.did(`removed the ${ROLE[list]} ${name}`);
}

export async function turnOffShared(s: Job, you: Who) {
  if (you.id === SHARED.id) throw new UserError(400, 'Get your own link first');
  const { value } = await loadSettings(s.store);
  await update(s.store, 'settings', 'guild', value, (saved) => ({
    ...saved,
    officerHash: null,
    sharedOff: { azureHash: s.firstOfficerKey ? hash(s.firstOfficerKey) : null },
  }));
  s.did('turned off the shared officer link');
}
