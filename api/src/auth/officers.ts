import { randomBytes } from 'node:crypto';
import type { OfficersView, Who } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import type { Job } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import {
  hash,
  loadOfficers,
  loadSettings,
  newKey,
  type Officer,
  SHARED,
  sharedHash,
} from './officer.ts';

const MAX_OFFICERS = 50;
/** These would make an entry look like it came from someone else. */
const TAKEN = ['shared link', 'weekly schedule'];

const NameShape = z.object({ name: z.string().trim().min(1).max(40) });

const change = (s: Job, edit: (officers: Officer[]) => Officer[]) =>
  update<Officer[]>(s.store, 'officers', 'guild', [], edit);

const find = (officers: Officer[], id: string) => {
  const officer = officers.find((x) => x.id === id);
  if (!officer) throw new UserError(404, 'That officer is not on the list');
  return officer;
};

export async function view(s: Job, you: Who): Promise<OfficersView> {
  const [officers, settings] = await Promise.all([loadOfficers(s.store), loadSettings(s.store)]);
  return {
    you: you.id,
    officers: officers
      .map(({ id, name, createdAt, lastUsed }) => ({ id, name, createdAt, lastUsed }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    sharedLink: sharedHash(settings.value, s.firstOfficerKey) !== null,
  };
}

/** The key is sent back once and only its hash is kept. */
export async function add(s: Job, body: unknown): Promise<{ key: string }> {
  const { name } = check(NameShape, body);
  const key = newKey();
  const officer: Officer = {
    id: randomBytes(8).toString('hex'),
    name,
    keyHash: hash(key),
    createdAt: s.now().toISOString(),
    lastUsed: null,
  };
  const lower = name.toLowerCase();
  if (TAKEN.includes(lower)) throw new UserError(400, 'Choose another name');
  await change(s, (officers) => {
    if (officers.some((x) => x.name.toLowerCase() === lower)) {
      throw new UserError(
        400,
        `${name} already has a link. Choose another name, or replace that link in Settings`,
      );
    }
    if (officers.length >= MAX_OFFICERS) {
      throw new UserError(400, `There can be up to ${MAX_OFFICERS} officers`);
    }
    return [...officers, officer];
  });
  s.did(`made an officer link for ${name}`);
  return { key };
}

export async function replace(s: Job, id: string): Promise<{ key: string }> {
  const key = newKey();
  const officers = await change(s, (all) => {
    find(all, id);
    return all.map((x) => (x.id === id ? { ...x, keyHash: hash(key), lastUsed: null } : x));
  });
  s.did(`replaced the officer link of ${find(officers, id).name}`);
  return { key };
}

export async function remove(s: Job, id: string) {
  let name = '';
  await change(s, (officers) => {
    name = find(officers, id).name;
    if (officers.length === 1) {
      throw new UserError(400, 'This is the only officer. Add another one first');
    }
    return officers.filter((x) => x.id !== id);
  });
  s.did(`removed the officer ${name}`);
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
