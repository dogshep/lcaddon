import type { Night, Sheet } from '@raid/shared';
import { z } from 'zod';
import { playerId } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { readEvent } from '../imports/raid-helper.ts';
import { parseReserves, readSheet } from '../imports/softres.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { writeTab } from './google-tab.ts';
import { emptySheet, getNight, NO_SIGNUPS, type SignupsRecord, sheetIds } from './records.ts';

/** Open pages ask every minute. A limit of a full minute would turn away one that asks just early. */
const REFRESH_EVERY_MS = 50_000;

const problem = (error: unknown) =>
  error instanceof UserError ? error.message : 'Reading the site failed';

async function refreshSignups(s: Services, night: Night, salt: string) {
  if (!night.eventId) return;
  const tried = s.now().toISOString();
  const toId = (discordId: string) => playerId(salt, discordId);
  try {
    const event = await readEvent(s.get, night.eventId, toId);
    await update<SignupsRecord>(s.store, 'signups', night.id, NO_SIGNUPS, (r) => ({
      ...r,
      imported: event.signups,
      refreshedAt: tried,
      triedAt: tried,
      error: null,
    }));
  } catch (error) {
    if (!(error instanceof UserError)) s.log(error);
    await update<SignupsRecord>(s.store, 'signups', night.id, NO_SIGNUPS, (r) => ({
      ...r,
      triedAt: tried,
      error: problem(error),
    }));
  }
}

async function refreshSheet(s: Services, id: string, salt: string) {
  const toId = (discordId: string) => playerId(salt, discordId);
  try {
    const reserves = await readSheet(s.get, id, toId);
    await update<Sheet>(s.store, 'sheet', id, emptySheet(id), () => ({
      id,
      reserves,
      refreshedAt: s.now().toISOString(),
      source: 'auto',
      error: null,
    }));
  } catch (error) {
    if (!(error instanceof UserError)) s.log(error);
    await update<Sheet>(s.store, 'sheet', id, emptySheet(id), (sheet) => ({
      ...sheet,
      error: problem(error),
    }));
  }
}

/** Reads both sites again, about once a minute at most. A failure keeps the last good data. */
export async function refresh(s: Services, id: string, force = false) {
  const { value: night } = await getNight(s, id);
  // A finished night is a record of what happened.
  if (night.status === 'finished') return;
  const now = s.now().toISOString();
  let due = force;
  // Mark the attempt before reading, so several visitors at once cause one read.
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    due =
      force || !r.triedAt || s.now().getTime() - new Date(r.triedAt).getTime() >= REFRESH_EVERY_MS;
    return due ? { ...r, triedAt: now } : r;
  });
  if (!due) return;
  const { salt } = await settingsOf(s);
  await Promise.all([
    refreshSignups(s, night, salt),
    ...sheetIds(night).map((sheet) => refreshSheet(s, sheet, salt)),
  ]);
  await writeTab(s, id);
}

const UPCOMING_MS = 14 * 24 * 60 * 60_000;
const RAIDING_MS = 6 * 60 * 60_000;
/** The automatic check can run every few minutes, which would be too often for the other sites. */
const UPCOMING_EVERY_MS = 50 * 60_000;

/** Keeps the Google Sheet current for the coming nights while nobody has their pages open. */
export async function refreshUpcoming(s: Services) {
  if (!(await settingsOf(s)).spreadsheetId) return;
  const now = s.now().getTime();
  let due = false;
  await update<{ at: string }>(s.store, 'schedule', 'refresh', { at: '' }, (last) => {
    due = !last.at || now - new Date(last.at).getTime() >= UPCOMING_EVERY_MS;
    return due ? { at: s.now().toISOString() } : last;
  });
  if (!due) return;
  const nights = (await s.store.list<Night>('night')).filter(({ value }) => {
    const wait = new Date(value.startTime).getTime() - now;
    return value.status !== 'finished' && wait > -RAIDING_MS && wait < UPCOMING_MS;
  });
  await Promise.all(nights.map(({ id }) => refresh(s, id).catch(s.log)));
}

export async function pasteSheet(s: Job, id: string, body: unknown) {
  const { csv } = check(z.object({ csv: z.string().max(500_000) }), body);
  const { salt } = await settingsOf(s);
  const reserves = parseReserves(csv, (x) => playerId(salt, x));
  await update<Sheet>(s.store, 'sheet', id, emptySheet(id), () => ({
    id,
    reserves,
    refreshedAt: s.now().toISOString(),
    source: 'pasted',
    error: null,
  }));
  s.did(`pasted a softres.it export with ${reserves.length} reserves`);
  return { reserves: reserves.length };
}
