import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  connectGoogle,
  notesIn,
  spreadsheetIdFrom,
  tabChanges,
  tabNumber,
} from '../src/google-sheet.ts';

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

/** Does to a grid what Google would do, for the changes that move or write cells. */
function apply(grid: string[][], changes: object[]) {
  type Range = { dimension: string; startIndex: number };
  // biome-ignore lint/suspicious/noExplicitAny: these are Google's request shapes
  for (const change of changes as any[]) {
    const { insertDimension, deleteDimension, moveDimension, updateCells } = change;
    if (insertDimension) {
      const { dimension, startIndex } = insertDimension.range as Range;
      if (dimension === 'ROWS') grid.splice(startIndex, 0, []);
      else for (const row of grid) if (row.length > startIndex) row.splice(startIndex, 0, '');
    }
    if (deleteDimension) grid.splice(deleteDimension.range.startIndex, 1);
    if (moveDimension) {
      const [row = []] = grid.splice(moveDimension.source.startIndex, 1);
      grid.splice(moveDimension.destinationIndex, 0, row);
    }
    if (updateCells) {
      const { rowIndex, columnIndex } = updateCells.start;
      updateCells.rows.forEach(({ values }: { values: object[] }, y: number) => {
        while (grid.length <= rowIndex + y) grid.push([]);
        const row = grid[rowIndex + y] as string[];
        values.forEach((cell, x) => {
          while (row.length <= columnIndex + x) row.push('');
          // biome-ignore lint/suspicious/noExplicitAny: as above
          const value = (cell as any).userEnteredValue;
          row[columnIndex + x] = String(value.stringValue ?? value.numberValue);
        });
      });
    }
  }
  return grid;
}

describe('what officers type', () => {
  const HEAD = ['Raid', 'Group', 'Spot', 'Name', 'Planner ID'];
  const own = { sheetId: tabNumber('night'), title: 'New' };
  const person = (raid: string, spot: number, name: string) => [raid, 1, spot, name, `id-${name}`];
  const write = (grid: string[][], people: (string | number)[][]) =>
    apply(grid, tabChanges([own], 'night', 'New', [HEAD, ...people], structuredClone(grid)));
  const notes = (grid: string[][]) =>
    Object.fromEntries(grid.filter((r) => r[5]).map((r) => [r[3], r[5]]));
  const start = () => {
    const grid = apply(
      [],
      tabChanges([], 'night', 'New', [
        HEAD,
        person('Raid 1', 1, 'Aldo'),
        person('Raid 1', 2, 'Bree'),
        person('Raid 2', 1, 'Cato'),
      ]),
    );
    (grid[1] as string[])[5] = 'about Aldo';
    (grid[3] as string[])[5] = 'about Cato';
    return grid;
  };

  it('stays with the person when rows move, come and go', () => {
    const grid = write(start(), [
      person('Raid 1', 1, 'Cato'),
      person('Raid 1', 2, 'Dora'),
      person('Raid 2', 1, 'Aldo'),
    ]);
    expect(grid.map((r) => r[3])).toEqual(['Name', 'Cato', 'Dora', 'Aldo']);
    expect(notes(grid)).toEqual({ Name: 'Notes', Cato: 'about Cato', Aldo: 'about Aldo' });
  });

  it('is kept when the person leaves, and is theirs again when they return', () => {
    const grid = write(start(), [person('Raid 1', 1, 'Bree')]);
    expect(grid.slice(2).map((r) => [r[0], r[3], r[5]])).toEqual([
      ['Not signed up', 'Aldo', 'about Aldo'],
      ['Not signed up', 'Cato', 'about Cato'],
    ]);
    write(grid, [person('Raid 1', 1, 'Aldo'), person('Raid 1', 2, 'Bree')]);
    expect(grid[1]?.slice(0, 6)).toEqual(['Raid 1', '1', '1', 'Aldo', 'id-Aldo', 'about Aldo']);
  });

  it('is kept below the list, however long the list gets', () => {
    const grid = start();
    grid.push([], ['Bring flasks']);
    const people = Array.from({ length: 8 }, (_, i) => person('Raid 1', i + 1, `New${i}`));
    write(grid, people);
    expect(grid.slice(1, 9).map((r) => r[3])).toEqual(people.map((p) => p[3]));
    expect(grid.filter((r) => r[0] === 'Bring flasks')).toHaveLength(1);
    expect(notes(grid)).toMatchObject({ Aldo: 'about Aldo', Cato: 'about Cato' });
  });

  it('keeps a renamed heading and survives sorting', () => {
    const grid = start();
    (grid[0] as string[])[5] = 'Our notes';
    const [head = [], ...rest] = grid;
    const sorted = write(
      [head, ...rest.reverse()],
      [person('Raid 1', 1, 'Aldo'), person('Raid 1', 2, 'Bree'), person('Raid 2', 1, 'Cato')],
    );
    expect(notes(sorted)).toEqual({ Name: 'Our notes', Aldo: 'about Aldo', Cato: 'about Cato' });
  });

  it('gives a person in two raids a row for each', () => {
    const both = [person('Raid 1', 1, 'Aldo'), person('Raid 2', 1, 'Aldo')];
    const grid = write([], both);
    (grid[2] as string[])[5] = 'second raid';
    write(grid, [...both].reverse());
    expect(grid[1]?.[0]).toBe('Raid 2');
    expect(grid[1]?.[5]).toBe('second raid');
  });

  it('is kept in a tab from before rows were marked', () => {
    const grid = [
      ['Raid', 'Group', 'Spot', 'Name'],
      ['Raid 1', '1', '1', 'Aldo', 'old note'],
      ['Raid 1', '1', '2', 'Bree'],
    ];
    write(grid, [person('Raid 1', 1, 'Bree'), person('Raid 1', 2, 'Aldo')]);
    expect(grid[2]).toEqual(['Raid 1', '1', '2', 'Aldo', 'id-Aldo', 'old note']);
    expect(grid).toHaveLength(3);
  });

  it('is only replaced while it still says what the planner read', () => {
    const grid = start();
    // An officer added a column before the notes.
    for (const row of grid) row.splice(5, 0, '');
    const people = [person('Raid 1', 1, 'Aldo'), person('Raid 1', 2, 'Bree')];
    expect(notesIn(grid, 5)).toContainEqual({ id: 'id-Aldo', note: 'about Aldo' });
    const changes = {
      'id-Aldo': { seen: ['older words'], text: 'from the page' },
      'id-Bree': { seen: [''], text: 'new for Bree' },
    };
    apply(
      grid,
      tabChanges([own], 'night', 'New', [HEAD, ...people], structuredClone(grid), changes),
    );
    expect(grid.slice(1, 3).map((r) => r[6])).toEqual(['about Aldo', 'new for Bree']);
  });

  it('is never cut off, and the other columns are locked once', () => {
    const wide = { ...own, rowCount: 500, columnCount: 30 };
    const first = JSON.stringify(
      tabChanges([wide], 'night', 'New', [HEAD], [], {}, 'planner@example.com'),
    );
    expect(first).toContain('"rowCount":500,"columnCount":30');
    expect(first).toContain('"editors":{"users":["planner@example.com"]}');
    const later = tabChanges([{ ...wide, guarded: true }], 'night', 'New', [HEAD]);
    expect(JSON.stringify(later)).not.toContain('addProtectedRange');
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
  await google?.writeTab(ID, 'night', 'Tuesday', [['Name']], {});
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
