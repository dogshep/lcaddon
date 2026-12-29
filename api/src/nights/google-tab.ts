import { type Night, nightRows } from '@raid/shared';
import { z } from 'zod';
import { hash } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import type { GoogleSheets, NoteChanges } from '../google-sheet.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import type { NotesRecord } from './records.ts';
import { view } from './view.ts';

/** How the night's tab in the Google Sheet is doing. */
export interface TabRecord {
  /** Stands for what the tab holds, so an unchanged night is not written again. */
  written: string | null;
  writtenAt: string | null;
  error: string | null;
  /** Someone is writing until this time. */
  busyUntil: string | null;
  /** The night changed while it was being written. */
  again: boolean;
}

const NO_TAB: TabRecord = {
  written: null,
  writtenAt: null,
  error: null,
  busyUntil: null,
  again: false,
};

const TAB_BUSY_MS = 60_000;

const TAB_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });

/** What the night's tab should hold now. */
async function tabOf(s: Services, spreadsheetId: string, id: string) {
  const data = await view(s, id, false);
  const title = `${TAB_DATE.format(new Date(data.night.startTime))} ${data.night.title}`;
  const rows = nightRows(data);
  return { title, rows, print: hash(JSON.stringify([spreadsheetId, title, rows])) };
}

/** The newer of the two notes, or both when each side changed, so nothing typed is lost. */
function mergeNote(site: string, last: string, seen: string[]): string {
  const typed = [...new Set(seen)].filter((x) => x !== last);
  if (typed.length === 0) return site;
  const sheet = typed.filter(Boolean).join(' | ');
  if (site === last || sheet.includes(site)) return sheet;
  return sheet ? `${sheet} | ${site}` : site;
}

/** Brings the tab and the notes up to date. Returns what the tab now holds. */
async function syncTab(
  s: Services,
  google: GoogleSheets,
  spreadsheetId: string,
  id: string,
  written: string | null,
) {
  const seen = new Map<string, string[]>();
  for (const { id: person, note } of await google.readNotes(spreadsheetId, id)) {
    seen.set(person, [...(seen.get(person) ?? []), note]);
  }
  const before = (await s.store.get<NotesRecord>('notes', id))?.value ?? {};
  const changes: NoteChanges = {};
  for (const person of new Set([...seen.keys(), ...Object.keys(before)])) {
    const { text, sheet } = before[person] ?? { text: '', sheet: '' };
    const inSheet = seen.get(person) ?? [];
    changes[person] = { seen: inSheet, text: mergeNote(text, sheet, inSheet) };
  }
  const tab = await tabOf(s, spreadsheetId, id);
  const stale = Object.values(changes).some((n) => n.seen.some((x) => x !== n.text));
  if (written !== tab.print || stale) {
    await google.writeTab(spreadsheetId, id, tab.title, tab.rows, changes);
  }
  const isNew = Object.entries(changes).some(([person, { text }]) => {
    const old = before[person] ?? { text: '', sheet: '' };
    return old.text !== text || old.sheet !== text;
  });
  if (isNew) {
    await update<NotesRecord>(s.store, 'notes', id, {}, (now) => {
      const next = { ...now };
      for (const [person, { text }] of Object.entries(changes)) {
        const old = now[person]?.text ?? '';
        // Keep what an officer saved on the page in the meantime. The next round writes it.
        const kept = old === (before[person]?.text ?? '') ? text : old;
        next[person] = { text: kept, sheet: text };
      }
      return next;
    });
  }
  return tab.print;
}

/**
 * Lets one writer at a time work on a tab, so an older write can never land on top of a newer one.
 * `write` gets what the tab held last, or null with `force`, and returns what it holds now. A
 * problem is saved for the page to show, and stops nothing else.
 */
export async function writeOnce(
  s: Services,
  key: string,
  force: boolean,
  write: (spreadsheetId: string, google: GoogleSheets, written: string | null) => Promise<string>,
) {
  const { spreadsheetId } = await settingsOf(s);
  if (!spreadsheetId) return;
  const until = () => new Date(s.now().getTime() + TAB_BUSY_MS).toISOString();
  try {
    let mine = false;
    let written: string | null = null;
    await update<TabRecord>(s.store, 'tab', key, NO_TAB, (r) => {
      mine = r.busyUntil === null || new Date(r.busyUntil) <= s.now();
      written = force ? null : r.written;
      return mine ? { ...r, busyUntil: until(), again: false } : { ...r, again: true };
    });
    while (mine) {
      let error: string | null = null;
      try {
        if (!s.google) throw new UserError(400, 'The Google key is missing in Azure');
        written = await write(spreadsheetId, s.google, written);
      } catch (reason) {
        if (!(reason instanceof UserError)) s.log(reason);
        error = reason instanceof UserError ? reason.message : 'Writing to Google failed';
        written = null;
      }
      await update<TabRecord>(s.store, 'tab', key, NO_TAB, (r) => {
        mine = r.again && !error;
        return {
          written,
          writtenAt: error ? r.writtenAt : s.now().toISOString(),
          error,
          busyUntil: mine ? until() : null,
          again: false,
        };
      });
    }
  } catch (error) {
    s.log(error);
  }
}

/** Syncs the night's tab with the planner. It writes only if something changed, or with `force`. */
export async function writeTab(s: Services, id: string, force = false) {
  // Its loot is on the Loot tab, and there is nothing else to show.
  if ((await s.store.get<Night>('night', id))?.value.lootOnly) return;
  await writeOnce(s, id, force, (spreadsheetId, google, written) =>
    syncTab(s, google, spreadsheetId, id, written),
  );
}

export async function saveNote(s: Job, id: string, person: string, body: unknown) {
  const { text } = check(z.object({ text: z.string().trim().max(500) }), body);
  const data = await view(s, id, false);
  const { name } = [...data.signups, ...data.gone].find((x) => x.id === person) ?? {};
  if (!name) {
    throw new UserError(404, 'That person is not on this night');
  }
  await update<NotesRecord>(s.store, 'notes', id, {}, (notes) => ({
    ...notes,
    [person]: { text, sheet: notes[person]?.sheet ?? '' },
  }));
  s.did(`${text ? 'changed' : 'removed'} the note on ${name}`, data.night);
  await writeTab(s, id);
}
