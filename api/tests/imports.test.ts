import { describe, expect, it } from 'vitest';
import { eventIdFrom, parseEvent } from '../src/imports/raid-helper.ts';
import { parseReserves, readSheet, sheetIdFrom } from '../src/imports/softres.ts';
import { CSV_HEAD, csv, discordId, EVENT, eventJson } from './samples.ts';

const toId = (id: string) => `code-${id.slice(-2)}`;

describe('links', () => {
  it('accepts event and sheet links or bare IDs', () => {
    expect(eventIdFrom(` https://raid-helper.xyz/event/${EVENT} `)).toBe(EVENT);
    expect(eventIdFrom(`https://raid-helper.dev/event/${EVENT}/`)).toBe(EVENT);
    expect(eventIdFrom(EVENT)).toBe(EVENT);
    expect(sheetIdFrom('https://softres.it/raid/Ab12Cd34')).toBe('Ab12Cd34');
    expect(sheetIdFrom('Ab12Cd34')).toBe('Ab12Cd34');
  });

  it.each([
    `https://example.com/event/${EVENT}`,
    `https://raid-helper.xyz.example.com/event/${EVENT}`,
    `https://raid-helper.xyz/event/${EVENT}@example.com`,
    '../../secrets',
    '',
  ])('refuses %s as an event', (link) => {
    expect(() => eventIdFrom(link)).toThrow('Raid-Helper');
  });

  it.each(['https://softres.io/raid/Ab12Cd34', 'https://softres.it/raid/../x', 'a?b=c'])(
    'refuses %s as a sheet',
    (link) => {
      expect(() => sheetIdFrom(link)).toThrow('softres.it');
    },
  );
});

describe('Raid-Helper events', () => {
  it('reads class, spec, role and status', () => {
    const event = parseEvent(
      eventJson([
        { n: 1, name: 'Aldo', spec: 'Protection1' },
        { n: 2, name: 'Bree', spec: 'Restoration1' },
        { n: 3, name: 'Cato', spec: 'Fire', as: 'Tentative' },
        { n: 4, name: 'Dune', as: 'Absence' },
        { n: 5, name: 'Esme', spec: 'Unheard Of' },
      ]),
      toId,
    );
    expect(event.title).toBe('Test Hyjal');
    expect(event.signups.map((s) => [s.name, s.className, s.role, s.status])).toEqual([
      ['Aldo', 'Paladin', 'tank', 'going'],
      ['Bree', 'Shaman', 'healer', 'going'],
      ['Cato', 'Mage', 'ranged', 'tentative'],
      ['Dune', 'Warrior', 'melee', 'absent'],
      ['Esme', null, null, 'going'],
    ]);
  });

  it('counts someone who signed up twice once', () => {
    const event = parseEvent(
      eventJson([
        { n: 1, name: 'Aldo', as: 'Bench' },
        { n: 1, name: 'Aldo', spec: 'Fire' },
      ]),
      toId,
    );
    expect(event.signups).toHaveLength(1);
    expect(event.signups[0]).toMatchObject({ spec: 'Fire', status: 'going' });
  });

  it('refuses data it does not understand', () => {
    expect(() => parseEvent('<html>', toId)).toThrow('does not understand');
    expect(() => parseEvent('{"status":"failed"}', toId)).toThrow('does not understand');
  });
});

describe('softres.it exports', () => {
  it('reads quoted fields and people without Discord', () => {
    const reserves = parseReserves(
      `\uFEFF${csv([{ n: 1, name: 'Aldo', item: 'Blade, of ""Tests""' }, { name: 'Pugsy' }])}\r\n`,
      toId,
    );
    expect(reserves).toHaveLength(2);
    expect(reserves[0]).toMatchObject({
      character: 'Aldo',
      item: 'Blade, of "Tests"',
      itemId: 101,
      boss: 'Test Boss',
      playerId: toId(discordId(1)),
    });
    expect(reserves[1]?.playerId).toBeNull();
  });

  it('accepts an empty sheet and refuses anything else', () => {
    expect(parseReserves(CSV_HEAD, toId)).toEqual([]);
    expect(() => parseReserves('hello', toId)).toThrow('CSV export');
  });

  it('reads a new sheet, which has no CSV headings, as empty', async () => {
    const answers = (sheet: string) => async (url: string) => (url.endsWith('/csv') ? '' : sheet);
    const read = (sheet: string) => readSheet(answers(sheet), 'abc123', toId);

    expect(await read('{"id":"abc123","hide_reserves":false,"reserves":[]}')).toEqual([]);
    for (const other of [
      '{"hide_reserves":false,"reserves":[{"id":1}]}',
      '{"hide_reserves":true,"reserves":[]}',
      '<html>',
    ]) {
      await expect(read(other)).rejects.toThrow('does not understand');
    }
  });
});
