import { generateKeyPairSync } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { connectGoogle, spreadsheetIdFrom, tabChanges, tabNumber } from '../src/google-sheet.ts';

afterEach(() => vi.unstubAllGlobals());

const ID = 'made-up-spreadsheet-id-0123456789';

it('reads sheet links and refuses other addresses', () => {
  const site = 'https://docs.google.com/spreadsheets';
  expect(spreadsheetIdFrom(`${site}/d/${ID}/edit?gid=0#gid=0`)).toBe(ID);
  expect(spreadsheetIdFrom(`${site}/u/1/d/${ID}`)).toBe(ID);
  expect(spreadsheetIdFrom(ID)).toBe(ID);
  for (const bad of [`https://example.com/spreadsheets/d/${ID}`, `${site}/d/../x`, '']) {
    expect(() => spreadsheetIdFrom(bad)).toThrow('Google Sheets link');
  }
});

it('adds a tab once, then updates it, and never writes a formula', () => {
  const rows = [['Name'], ['=1+1']];
  const added = tabChanges([], 'night', "Tuesday: Shep's [raid]", rows);
  expect(added[0]).toMatchObject({ addSheet: { properties: { title: 'Tuesday Sheps raid' } } });
  expect(JSON.stringify(added)).toContain('{"stringValue":"=1+1"}');
  expect(JSON.stringify(added)).not.toContain('formulaValue');
  const own = { sheetId: tabNumber('night'), title: 'Old' };
  expect(tabChanges([own], 'night', 'New', rows)[0]).toHaveProperty('updateSheetProperties');
  const other = { sheetId: 5, title: 'new' };
  expect(tabChanges([other], 'night', 'New', rows)[0]).toMatchObject({
    addSheet: { properties: { title: 'New (nigh)' } },
  });
});

it('signs in once and writes in one step', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const keyFile = JSON.stringify({
    client_email: 'robot@example.com',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  });
  const calls: string[] = [];
  let status = 200;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url.split('?')[0]}`);
    if (url.includes('oauth2')) return Response.json({ access_token: 't', expires_in: 3600 });
    expect(init.headers).toMatchObject({ authorization: 'Bearer t' });
    return Response.json({ properties: { title: 'Raids' }, sheets: [] }, { status });
  });
  const google = connectGoogle(keyFile, () => new Date());
  expect(await google?.name(ID)).toBe('Raids');
  await google?.writeTab(ID, 'night', 'Tuesday', [['Name']]);
  const sheet = `https://sheets.googleapis.com/v4/spreadsheets/${ID}`;
  expect(calls).toEqual([
    'POST https://oauth2.googleapis.com/token',
    `GET ${sheet}`,
    `GET ${sheet}`,
    `POST ${sheet}:batchUpdate`,
  ]);
  status = 403;
  await expect(google?.name(ID)).rejects.toThrow('Share the sheet with robot@example.com');
});

it('is off without a key, and never repeats a broken one', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(connectGoogle(undefined, () => new Date())).toBeNull();
  expect(connectGoogle('{"private_key":"secret', () => new Date())).toBeNull();
  expect(JSON.stringify(log.mock.calls)).not.toContain('secret');
});
