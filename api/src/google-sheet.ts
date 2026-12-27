import { createHash, createSign } from 'node:crypto';
import { z } from 'zod';
import { UserError } from './errors.ts';

type Cell = string | number;

/** The part of Google Sheets this tool uses, so tests can stand in for it. */
export interface GoogleSheets {
  /** Officers share their spreadsheet with this address. */
  email: string;
  /** Reads the spreadsheet's name, which also shows that the tool can open it. */
  name(spreadsheetId: string): Promise<string>;
  /** Fills the tab that belongs to `owner`, making it if needed. */
  writeTab(spreadsheetId: string, owner: string, title: string, rows: Cell[][]): Promise<void>;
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
}

/** One list of changes, which Google applies completely or not at all. */
export function tabChanges(tabs: Tab[], owner: string, title: string, rows: Cell[][]) {
  const sheetId = tabNumber(owner);
  const wanted = title.replace(/[[\]:*?/\\']/g, '').slice(0, 80);
  const taken = tabs.some(
    (t) => t.sheetId !== sheetId && t.title.toLowerCase() === wanted.toLowerCase(),
  );
  const properties = {
    sheetId,
    title: taken ? `${wanted} (${owner.slice(0, 4)})` : wanted,
    gridProperties: {
      rowCount: rows.length + 20,
      columnCount: rows[0]?.length ?? 1,
      frozenRowCount: 1,
    },
  };
  const exists = tabs.some((t) => t.sheetId === sheetId);
  return [
    exists
      ? { updateSheetProperties: { properties, fields: 'title,gridProperties' } }
      : { addSheet: { properties: { ...properties, index: 0 } } },
    // Clear what an earlier save left behind.
    { updateCells: { range: { sheetId }, fields: 'userEnteredValue' } },
    {
      updateCells: {
        start: { sheetId, rowIndex: 0, columnIndex: 0 },
        fields: 'userEnteredValue,userEnteredFormat.textFormat.bold',
        rows: rows.map((row, i) => ({
          values: row.map((value) => ({
            // Text is stored as text, so a name such as "=1+1" never runs as a formula.
            userEnteredValue:
              typeof value === 'number' ? { numberValue: value } : { stringValue: value },
            userEnteredFormat: { textFormat: { bold: i === 0 } },
          })),
        })),
      },
    },
    {
      autoResizeDimensions: {
        dimensions: {
          sheetId,
          dimension: 'COLUMNS',
          startIndex: 0,
          endIndex: rows[0]?.length ?? 1,
        },
      },
    },
  ];
}

const KeyShape = z.object({ client_email: z.string(), private_key: z.string() });
const TokenShape = z.object({ access_token: z.string(), expires_in: z.number() });
const BookShape = z.object({
  properties: z.object({ title: z.string() }),
  sheets: z.array(
    z.object({ properties: z.object({ sheetId: z.number().catch(0), title: z.string() }) }),
  ),
});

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
  const open = async (id: string) =>
    BookShape.parse(await call(`${id}?fields=properties.title,sheets.properties(sheetId,title)`));

  return {
    email: key.client_email,
    name: async (id) => (await open(id)).properties.title,
    async writeTab(id, owner, title, rows) {
      const tabs = (await open(id)).sheets.map((s) => s.properties);
      await call(`${id}:batchUpdate`, { requests: tabChanges(tabs, owner, title, rows) });
    },
  };
}
