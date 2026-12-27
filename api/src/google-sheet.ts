import { createHash, createSign } from 'node:crypto';
import { PLANNER_COLUMNS } from '@raid/shared';
import { z } from 'zod';
import { UserError } from './errors.ts';

type Cell = string | number;

/**
 * The note each person should have. It only replaces a cell that is empty in a new row or that
 * still holds something in `seen`, so a note typed a moment ago is never lost.
 */
export type NoteChanges = Record<string, { seen: string[]; text: string }>;

/** The part of Google Sheets this tool uses, so tests can stand in for it. */
export interface GoogleSheets {
  /** Officers share their spreadsheet with this address. */
  email: string;
  /** Reads the spreadsheet's name, which also shows that the tool can open it. */
  name(spreadsheetId: string): Promise<string>;
  /** What is in the Notes column now. Someone in two raids comes back twice. */
  readNotes(spreadsheetId: string, owner: string): Promise<{ id: string; note: string }[]>;
  /** Fills the tab that belongs to `owner`, making it if needed. */
  writeTab(
    spreadsheetId: string,
    owner: string,
    title: string,
    rows: Cell[][],
    notes: NoteChanges,
  ): Promise<void>;
  /** Fills a tab that is only a list, so it holds these rows and nothing else. */
  writeList(spreadsheetId: string, owner: string, title: string, rows: Cell[][]): Promise<void>;
}

/** Accepts a Google Sheets link, or just its ID. */
export function spreadsheetIdFrom(link: string): string {
  const id = link
    .trim()
    .match(
      /^(?:https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/)?([\w-]{25,80})(?:[/?#].*)?$/,
    )?.[1];
  if (!id) throw new UserError(400, 'That is not a Google Sheets link');
  return id;
}

export const spreadsheetLink = (id: string) => `https://docs.google.com/spreadsheets/d/${id}/edit`;

/** A tab keeps the same number for its whole life, so renaming a night renames its tab. */
export const tabNumber = (owner: string) =>
  createHash('sha256').update(owner).digest().readUInt32BE(0) % 2_000_000_000;

interface Tab {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
  /** Whether the planner's columns are already locked. */
  guarded?: boolean;
}

const GUARD = 'Only the raid planner changes these columns. Type in the Notes column.';
const LIST_GUARD = 'Only the raid planner changes this list.';

/** Column positions shared with nightRows. The last one is hidden and tells whose row it is. */
const NAME = 3;
const KEY_HEADING = 'Planner ID';
const isKeyRow = (row: string[], key: number) => row[key] === KEY_HEADING;

/** Officers may add columns, so the notes are found by their heading. */
function notesColumn(cells: string[][], width: number): number {
  const heading = cells.find((row) => isKeyRow(row, width - 1)) ?? [];
  const found = heading.findIndex((x, i) => i >= width && x.trim().toLowerCase() === 'notes');
  return found < 0 ? width : found;
}

/** Reads the notes of every marked row. `width` counts the planner's own columns. */
export function notesIn(cells: string[][], width: number): { id: string; note: string }[] {
  const key = width - 1;
  if (!cells.some((row) => isKeyRow(row, key))) return [];
  const column = notesColumn(cells, width);
  return cells.flatMap((row) => {
    const id = row[key]?.trim();
    return id && id !== KEY_HEADING ? [{ id, note: row[column]?.trim() ?? '' }] : [];
  });
}

const isBlank = (row: string[] | undefined) => !row?.some((cell) => cell.trim());

/**
 * One list of changes, which Google applies completely or not at all. `cells` is what the tab
 * holds now. Rows are moved, not rewritten, so whatever officers typed beside a person stays with
 * that person, and rows that officers added themselves are left alone.
 */
export function tabChanges(
  tabs: Tab[],
  owner: string,
  title: string,
  rows: Cell[][],
  cells: string[][] = [],
  notes: NoteChanges = {},
  plannerEmail = '',
) {
  const sheetId = tabNumber(owner);
  const old = tabs.find((t) => t.sheetId === sheetId);
  const width = rows[0]?.length ?? 1;
  const key = width - 1;
  const wanted = title.replace(/[[\]:*?/\\']/g, '').slice(0, 80);
  const taken = tabs.some(
    (t) => t.sheetId !== sheetId && t.title.toLowerCase() === wanted.toLowerCase(),
  );
  const properties = {
    sheetId,
    title: taken ? `${wanted} (${owner.slice(0, 4)})` : wanted,
    gridProperties: {
      // Never smaller, because that would cut off what officers typed.
      rowCount: Math.max(rows.length + 20, old?.rowCount ?? 0),
      columnCount: Math.max(width + 5, old?.columnCount ?? 0),
      frozenRowCount: 1,
    },
  };
  const grid = 'gridProperties.';
  const fields = `title,${grid}rowCount,${grid}columnCount,${grid}frozenRowCount`;
  const changes: object[] = [
    old
      ? { updateSheetProperties: { properties, fields } }
      : { addSheet: { properties: { ...properties, index: 0 } } },
  ];
  const lines = (dimension: 'ROWS' | 'COLUMNS', startIndex: number) => ({
    sheetId,
    dimension,
    startIndex,
    endIndex: startIndex + 1,
  });

  let now = cells;
  const marked = now.some((row) => isKeyRow(row, key));
  if (!marked && now.some((row) => row[key]?.trim())) {
    // A tab from before rows were marked, with something typed where the marks go.
    changes.push({ insertDimension: { range: lines('COLUMNS', key), inheritFromBefore: true } });
    now = now.map((row) => [...row.slice(0, key), '', ...row.slice(key)]);
  }

  // Find each person's row. Someone in two raids has two, so the same raid is tried first.
  const found = new Map<number, string[]>();
  const used = new Set<string[]>();
  const pair = (fits: (row: string[], target: Cell[]) => boolean) => {
    rows.forEach((target, i) => {
      if (found.has(i)) return;
      const row = now.find((r) => !used.has(r) && fits(r, target));
      if (!row) return;
      found.set(i, row);
      used.add(row);
    });
  };
  pair((r, t) => r[key] === t[key] && r[0] === t[0]);
  pair((r, t) => r[key] === t[key]);
  if (!marked) pair((r, t) => r[NAME] === t[NAME]);

  const order = [...now];
  rows.forEach((_, i) => {
    const row = found.get(i);
    const from = row ? order.indexOf(row) : -1;
    if (row && from !== i) {
      changes.push({ moveDimension: { source: lines('ROWS', from), destinationIndex: i } });
      order.splice(from, 1);
      order.splice(i, 0, row);
    } else if (!row && i < order.length && !isBlank(order[i])) {
      changes.push({ insertDimension: { range: lines('ROWS', i), inheritFromBefore: i > 1 } });
      order.splice(i, 0, []);
    } else if (!row) order[i] = [];
  });

  changes.push({
    updateCells: {
      start: { sheetId, rowIndex: 0, columnIndex: 0 },
      fields: 'userEnteredValue,userEnteredFormat.textFormat.bold',
      rows: toCells(rows),
    },
  });
  const text = (rowIndex: number, columnIndex: number, values: string[], bold: boolean) => ({
    updateCells: {
      start: { sheetId, rowIndex, columnIndex },
      fields: 'userEnteredValue,userEnteredFormat.textFormat.bold',
      rows: [
        {
          values: values.map((stringValue) => ({
            userEnteredValue: { stringValue },
            userEnteredFormat: { textFormat: { bold } },
          })),
        },
      ],
    },
  });
  if (!order[0]?.[width]?.trim()) changes.push(text(0, width, ['Notes'], true));

  const column = notesColumn(now, width);
  rows.forEach((target, i) => {
    const note = notes[String(target[key])];
    const cell = order[i]?.[column]?.trim() ?? '';
    const isNew = !found.has(i) && cell === '';
    if (note && note.text !== cell && (isNew || note.seen.includes(cell))) {
      changes.push(text(i, column, [note.text], false));
    }
  });

  // Someone who is gone keeps their row only if there is a note beside it. From the bottom up,
  // so that deleting one row does not renumber the next.
  for (let i = order.length - 1; i >= rows.length; i--) {
    const row = order[i];
    if (!row?.[key]?.trim()) continue;
    if (isBlank(row.slice(width))) {
      changes.push({ deleteDimension: { range: lines('ROWS', i) } });
    } else changes.push(text(i, 0, ['Not signed up', '', ''], false));
  }

  changes.push(
    {
      autoResizeDimensions: {
        dimensions: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: key },
      },
    },
    {
      updateDimensionProperties: {
        range: lines('COLUMNS', key),
        properties: { hiddenByUser: true },
        fields: 'hiddenByUser',
      },
    },
  );
  if (!old?.guarded) changes.push(guard(sheetId, width, plannerEmail));
  return changes;
}

const toCells = (rows: Cell[][]) =>
  rows.map((row, i) => ({
    values: row.map((value) => ({
      // Text is stored as text, so a name such as "=1+1" never runs as a formula.
      userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: value },
      userEnteredFormat: { textFormat: { bold: i === 0 } },
    })),
  }));

/** Locks the planner's columns. Google still lets the person who owns the spreadsheet edit them. */
const guard = (sheetId: number, width: number, plannerEmail: string, description = GUARD) => ({
  addProtectedRange: {
    protectedRange: {
      range: { sheetId, startColumnIndex: 0, endColumnIndex: width },
      description,
      editors: { users: [plannerEmail] },
    },
  },
});

/** One list of changes that replaces what a list tab holds. */
export function listChanges(
  tabs: Tab[],
  owner: string,
  title: string,
  rows: Cell[][],
  plannerEmail: string,
) {
  const sheetId = tabNumber(owner);
  const old = tabs.find((t) => t.sheetId === sheetId);
  const width = rows[0]?.length ?? 1;
  const taken = tabs.some(
    (t) => t.sheetId !== sheetId && t.title.toLowerCase() === title.toLowerCase(),
  );
  const size = {
    rowCount: Math.max(rows.length + 20, old?.rowCount ?? 0),
    columnCount: Math.max(width, old?.columnCount ?? 0),
    frozenRowCount: 1,
  };
  const fields = 'gridProperties(rowCount,columnCount,frozenRowCount)';
  return [
    old
      ? { updateSheetProperties: { properties: { sheetId, gridProperties: size }, fields } }
      : {
          addSheet: {
            properties: {
              sheetId,
              title: taken ? `${title} (raid planner)` : title,
              gridProperties: size,
            },
          },
        },
    // Without values this empties the cells, so a shorter list leaves nothing behind.
    {
      updateCells: {
        range: { sheetId, startColumnIndex: 0, endColumnIndex: width },
        fields: 'userEnteredValue',
      },
    },
    {
      updateCells: {
        start: { sheetId, rowIndex: 0, columnIndex: 0 },
        fields: 'userEnteredValue,userEnteredFormat.textFormat.bold',
        rows: toCells(rows),
      },
    },
    {
      autoResizeDimensions: {
        dimensions: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: width },
      },
    },
    ...(old?.guarded ? [] : [guard(sheetId, width, plannerEmail, LIST_GUARD)]),
  ];
}

const KeyShape = z.object({ client_email: z.string(), private_key: z.string() });
const TokenShape = z.object({ access_token: z.string(), expires_in: z.number() });
const BookShape = z.object({
  properties: z.object({ title: z.string() }),
  sheets: z.array(
    z.object({
      properties: z.object({
        sheetId: z.number().catch(0),
        title: z.string(),
        gridProperties: z
          .object({ rowCount: z.number().optional(), columnCount: z.number().optional() })
          .optional(),
      }),
      protectedRanges: z.array(z.object({ description: z.string().optional() })).optional(),
    }),
  ),
});

const CellsShape = z.object({
  valueRanges: z
    .array(z.object({ valueRange: z.object({ values: z.array(z.array(z.string())).optional() }) }))
    .optional(),
});

const FIELDS =
  'properties.title,sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)),protectedRanges.description)';

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Connects with the key file of a Google service account. Returns null when there is none. */
export function connectGoogle(keyFile: string | undefined, now: () => Date): GoogleSheets | null {
  if (!keyFile?.trim()) return null;
  let key: z.infer<typeof KeyShape>;
  try {
    key = KeyShape.parse(JSON.parse(keyFile));
  } catch {
    // Never include the reason, because it could quote the key.
    console.error('GOOGLE_KEY is not a service account key file');
    return null;
  }
  let token: { text: string; until: number } | null = null;

  async function send(url: string, init: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new UserError(502, 'Google did not answer');
    }
    if (response.ok) return response.json();
    if (response.status === 403 || response.status === 404) {
      throw new UserError(
        400,
        `Google refused. Share the sheet with ${key.client_email} as an Editor`,
      );
    }
    throw new UserError(502, `Google answered with error ${response.status}`);
  }

  async function signIn(): Promise<string> {
    const time = Math.floor(now().getTime() / 1000);
    if (token && token.until > time + 60) return token.text;
    const claim = `${base64({ alg: 'RS256', typ: 'JWT' })}.${base64({
      iss: key.client_email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: time,
      exp: time + 3600,
    })}`;
    let signature: string;
    try {
      signature = createSign('RSA-SHA256').update(claim).sign(key.private_key, 'base64url');
    } catch {
      throw new UserError(500, 'The Google key in Azure is not complete');
    }
    const reply = TokenShape.parse(
      await send('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: `${claim}.${signature}`,
        }),
      }),
    );
    token = { text: reply.access_token, until: time + reply.expires_in };
    return token.text;
  }

  const call = async (path: string, body?: object) =>
    send(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: `Bearer ${await signIn()}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const cellsOf = async (id: string, sheetId: number) => {
    const found = CellsShape.parse(
      await call(`${id}/values:batchGetByDataFilter`, {
        dataFilters: [{ gridRange: { sheetId } }],
        majorDimension: 'ROWS',
      }),
    );
    return found.valueRanges?.[0]?.valueRange.values ?? [];
  };
  const open = async (id: string) => BookShape.parse(await call(`${id}?fields=${FIELDS}`));
  const tabsOf = async (id: string): Promise<Tab[]> =>
    (await open(id)).sheets.map(({ properties: p, protectedRanges }) => ({
      sheetId: p.sheetId,
      title: p.title,
      ...p.gridProperties,
      guarded:
        protectedRanges?.some((r) => r.description === GUARD || r.description === LIST_GUARD) ??
        false,
    }));

  return {
    email: key.client_email,
    name: async (id) => (await open(id)).properties.title,
    async readNotes(id, owner) {
      const sheetId = tabNumber(owner);
      const { sheets } = await open(id);
      if (!sheets.some((s) => s.properties.sheetId === sheetId)) return [];
      return notesIn(await cellsOf(id, sheetId), PLANNER_COLUMNS);
    },
    async writeTab(id, owner, title, rows, notes) {
      const tabs = await tabsOf(id);
      const sheetId = tabNumber(owner);
      const cells = tabs.some((t) => t.sheetId === sheetId) ? await cellsOf(id, sheetId) : [];
      await call(`${id}:batchUpdate`, {
        requests: tabChanges(tabs, owner, title, rows, cells, notes, key.client_email),
      });
    },
    async writeList(id, owner, title, rows) {
      await call(`${id}:batchUpdate`, {
        requests: listChanges(await tabsOf(id), owner, title, rows, key.client_email),
      });
    },
  };
}
