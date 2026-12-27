import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readLoot } from '../src/index.ts';

const HEAD = 'dateTime,character,itemID,offspec,id';
const lines = (...rows: string[]) => readLoot([HEAD, ...rows].join('\n'));
const pack = (data: unknown) => deflateSync(JSON.stringify(data)).toString('base64');

describe('the award history', () => {
  it('reads awards, and long ids do no harm', async () => {
    const read = await lines(
      '2027-01-05,Moro Ashfall,278932,1,12345678901234567890123',
      '2027-01-05,_disenchanted,278992,0,1',
    );
    expect(read).toEqual({
      sheetId: null,
      ignored: 0,
      unread: [],
      awards: [
        { itemId: 278932, character: 'Moro Ashfall', at: '2027-01-05', offspec: true },
        { itemId: 278992, character: '', at: '2027-01-05', offspec: false },
      ],
    });
  });

  it('works without a heading, with repeated ones and with Windows line ends', async () => {
    const row = '2027-01-05,Moro Ashfall,1,0,1';
    expect((await readLoot(row)).awards).toHaveLength(1);
    expect((await readLoot([HEAD, row, '', HEAD, row].join('\r\n'))).awards).toHaveLength(2);
  });

  it('takes times as Eastern and drops realms', async () => {
    const { awards } = await lines(
      '2027-01-05 23:15:10,Moro  Ashfall-TestRealm,1,0,1',
      '2027-07-05T00:30,Moro Ashfall-Test Realm,1,,1',
    );
    expect(awards).toMatchObject([
      { at: '2027-01-06T04:15:00.000Z', character: 'Moro Ashfall' },
      { at: '2027-07-05T04:30:00.000Z', character: 'Moro Ashfall', offspec: null },
    ]);
  });

  it('counts other lines, and shows awards it cannot read', async () => {
    const bad = ['2027-02-31,Moro,1,0,1', '05/01/2027,Moro,1,0,1', '2027-01-05,Moro,x,0,1'];
    const read = await lines('hello', '2027-01-05,Moro,1,0,1', ...bad, '2027-01-05,,1,0,1');
    expect(read.awards).toHaveLength(1);
    expect(read.ignored).toBe(1);
    expect(read.unread).toEqual([...bad, '2027-01-05,,1,0,1']);
  });

  it('accepts an export without awards, and says what to do with other text', async () => {
    expect((await readLoot(HEAD)).awards).toEqual([]);
    for (const text of ['', 'hello', 'a,b,c,d,e', '{"a":1}', 'x'.repeat(30)]) {
      await expect(readLoot(text)).rejects.toThrow('type /gl export');
    }
    await expect(readLoot('a,'.repeat(600_000))).rejects.toThrow('too long');
  });
});

describe('the softres.it result', () => {
  const award = { itemID: 5, awardedTo: 'Moro Ashfall', timestamp: 1799200000, rolls: [] };

  it('reads the sheet, winners and times', async () => {
    const text = pack({ ID: 'abc123', data: [award, { ...award, awardedTo: null }] });
    const read = await readLoot(`${text.slice(0, 40)}\n${text.slice(40)}`);
    expect(read.sheetId).toBe('abc123');
    expect(read.unread).toEqual(['Item 5']);
    const at = '2027-01-06T01:46:40.000Z';
    expect(read.awards).toEqual([{ itemId: 5, character: 'Moro Ashfall', at, offspec: null }]);
  });

  it('refuses something else, and text that unpacks to too much', async () => {
    await expect(readLoot(pack({ hello: 'world, this is not loot' }))).rejects.toThrow(
      '/gl export',
    );
    const huge = pack({ ID: 'abc123', data: [], more: 'x'.repeat(5_000_000) });
    await expect(readLoot(huge)).rejects.toThrow('too long');
  });
});
