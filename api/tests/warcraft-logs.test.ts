import { spellOf, WELL_FED } from '@raid/shared';
import { describe, expect, it, vi } from 'vitest';
import {
  connectWarcraftLogs,
  readReport,
  reportCode,
  type WarcraftLogs,
} from '../src/imports/warcraft-logs.ts';

const CODE = 'aB3dE5gH7jK9mN1p';
const NOW = new Date('2027-01-06T12:00:00Z');
const START = Date.UTC(2027, 0, 6, 1);
const FLASK = spellOf('Flask of the Titans');
const RAGE = spellOf('Mighty Rage Potion');
const MONGOOSE = spellOf('Elixir of the Mongoose');

const REPORT = {
  title: 'Made-up raid',
  startTime: START,
  endTime: START + 900_000,
  zone: { name: 'Hyjal Summit' },
  fights: [
    { id: 1, encounterID: 0, name: 'Trash', startTime: 0, endTime: 5 },
    {
      id: 2,
      encounterID: 77,
      name: 'Test Boss',
      kill: true,
      startTime: 1000,
      endTime: 9000,
      gameZone: { name: "Onyxia's Lair" },
      friendlyPlayers: [4, 5, null, 99],
      friendlySpecs: ['Fury', null, null, null],
    },
  ],
  masterData: {
    actors: [
      { id: 4, name: 'Aldo Tankard', subType: 'Warrior' },
      { id: 5, name: 'Bree Holy', subType: 'Priest' },
    ],
  },
};
type Events = Record<string, object[][]>;

/** Answers like Warcraft Logs, with each kind of event in pages. */
function site(report: object | null = REPORT, events: Events = {}, asked: object[] = []) {
  const call: WarcraftLogs = async (host, query, variables) => {
    const kind = query.match(/dataType: (\w+)/)?.[1];
    asked.push({ host, kind, ...variables });
    const early = variables.fights === null;
    const whole = kind === 'Casts' ? events.Mana : events.Between;
    const pages = early ? [] : (events[kind ?? ''] ?? []);
    const at = variables.start === 1000 ? 0 : Number(variables.start) - 1000;
    const found = kind
      ? {
          events: {
            data: early ? (whole?.[0] ?? []) : (pages[at] ?? []),
            nextPageTimestamp: !early && at + 1 < pages.length ? 1000 + at + 1 : null,
          },
        }
      : report;
    return { status: 200, text: JSON.stringify({ data: { reportData: { report: found } } }) };
  };
  return call;
}
const read = (call: WarcraftLogs) => readReport(call, CODE, () => NOW);
const failing =
  (status: number, text: string): WarcraftLogs =>
  async () => ({ status, text });
const problem = (message: string) =>
  failing(200, JSON.stringify({ errors: [{ message }], data: { reportData: { report: null } } }));

describe('report links', () => {
  it('takes only a report on Warcraft Logs', () => {
    for (const link of [
      `https://forever.warcraftlogs.com/reports/${CODE}`,
      `https://www.warcraftlogs.com/reports/${CODE}?fight=3&type=damage-done`,
      ` https://warcraftlogs.com/reports/${CODE}/#fight=last `,
    ]) {
      expect(reportCode(link)).toBe(CODE);
    }
    expect(reportCode(`https://forever.warcraftlogs.com/reports/a:${CODE}`)).toBe(`a:${CODE}`);
    for (const link of [
      CODE,
      `http://www.warcraftlogs.com/reports/${CODE}`,
      `https://warcraftlogs.com.example.com/reports/${CODE}`,
      `https://notwarcraftlogs.com/reports/${CODE}`,
      'https://www.warcraftlogs.com/reports/short',
      'https://www.warcraftlogs.com/guild/id/1',
    ]) {
      expect([link, reportCode(link)]).toEqual([link, null]);
    }
  });
});

describe('reading a report', () => {
  it('keeps the bosses, who was there and what they had', async () => {
    const at = { timestamp: 1000, fight: 2 };
    const { log, start, uploading } = await read(
      site(REPORT, {
        CombatantInfo: [
          [
            {
              ...at,
              type: 'combatantinfo',
              sourceID: 4,
              auras: [
                { ability: FLASK, name: 'Flask of the Titans' },
                { ability: 555001, name: 'Well Fed' },
                { ability: 1243969, name: 'Well Fed XP Boost' },
                { ability: 555002, name: 'A class buff' },
              ],
              gear: [{ id: 1 }, { id: 2, temporaryEnchant: 1643 }],
            },
          ],
        ],
        Casts: [[{ ...at, type: 'cast', sourceID: 4, abilityGameID: RAGE }]],
      }),
    );
    expect({ start, uploading }).toEqual({ start: '2027-01-06T01:00:00.000Z', uploading: false });
    expect(log).toEqual({
      title: 'Made-up raid',
      mana: [],
      raiders: [
        { name: 'Aldo Tankard', className: 'Warrior' },
        { name: 'Bree Holy', className: 'Priest' },
      ],
      fights: [
        {
          boss: 'Test Boss',
          at: START + 1000,
          kill: true,
          typeId: 'onyxias-lair',
          raiders: [
            {
              who: 0,
              spec: 'Fury',
              pull: [FLASK, WELL_FED],
              later: [RAGE],
              listed: true,
              weapon: [1643],
            },
            { who: 1, spec: null, pull: [], later: [], listed: false, weapon: null },
          ],
        },
      ],
    });
  });

  it('finds elixirs the game leaves out of its list, if they were drunk before the pull', async () => {
    const [mageblood, whale, force] = [
      spellOf('Greater Mageblood Elixir'),
      spellOf('Elixir of the Whale'),
      spellOf('Elixir of Minor Force'),
    ];
    const late = {
      ...REPORT,
      fights: REPORT.fights.map((f) => (f.id === 2 ? { ...f, endTime: 4_000_000 } : f)),
    };
    const buff = (type: string, abilityGameID: number, timestamp: number, targetID = 4) => ({
      type,
      abilityGameID,
      timestamp,
      targetID,
    });
    const between = [
      buff('applybuff', mageblood, 100),
      buff('applybuff', whale, 200),
      buff('applybuff', force, 300, 5),
      buff('removebuff', whale, 900),
      buff('applybuff', whale, 5000),
    ];
    const { log } = await read(site(late, { Between: [between] }));
    expect(log.fights[0]?.raiders.map((r) => r.pull)).toEqual([[mageblood], [force]]);
  });

  it('still reads a report that doesn’t tell what happened between bosses', async () => {
    const answers = site();
    const { log } = await read(async (host, query, variables) =>
      variables.fights === null
        ? { status: 200, text: JSON.stringify({ errors: [{ message: 'No fights' }] }) }
        : answers(host, query, variables),
    );
    expect(log.fights).toHaveLength(1);
    expect(log.mana).toBeUndefined();
  });

  it('finds mana potions and runes on bosses and on trash', async () => {
    const [potion, rune] = [spellOf('Major Mana Potion'), spellOf('Dark Rune')];
    const cast = (abilityGameID: number, timestamp: number, sourceID = 5, type = 'cast') => ({
      type,
      abilityGameID,
      timestamp,
      sourceID,
    });
    const casts = [
      cast(potion, 500),
      cast(rune, 2000, 5, 'begincast'),
      cast(rune, 2000),
      cast(potion, 9500),
      cast(RAGE, 9500),
      cast(potion, 9500, 99),
    ];
    const { log } = await read(site(REPORT, { Mana: [casts] }));
    expect(log.mana).toEqual([
      { who: 1, spell: potion, at: START + 500, boss: false },
      { who: 1, spell: rune, at: START + 2000, boss: true },
      { who: 1, spell: potion, at: START + 9500, boss: false },
    ]);
  });

  it('works out what was there at the pull when the log has no list', async () => {
    const buff = (type: string, abilityGameID: number, timestamp: number) => ({
      type,
      abilityGameID,
      timestamp,
      fight: 2,
      targetID: 4,
    });
    const { log } = await read(
      site(REPORT, {
        Buffs: [
          [buff('removebuff', FLASK, 1500), buff('applybuff', MONGOOSE, 2000)],
          // Food is only asked for by its name, and its number can be anything.
          [buff('applybuff', FLASK, 3000), buff('refreshbuff', 555001, 3500)],
          [buff('removebuff', MONGOOSE, 4000)],
        ],
      }),
    );
    expect(log.fights[0]?.raiders[0]).toMatchObject({
      pull: [FLASK, WELL_FED],
      later: [MONGOOSE],
      listed: false,
    });
  });

  it('asks the main site when the WoW Forever one doesn’t know the report', async () => {
    const asked: { host?: string }[] = [];
    const forever = site(null, {}, asked);
    const main = site(REPORT, {}, asked);
    await read((host, ...rest) => (host === 'forever' ? forever : main)(host, ...rest));
    expect(asked.map((x) => x.host)).toEqual(['forever', ...Array(6).fill('www')]);
  });

  it('says when a report is still being uploaded', async () => {
    const live = { ...REPORT, endTime: NOW.getTime() - 60_000 };
    expect((await read(site(live))).uploading).toBe(true);
  });

  it('explains what is wrong', async () => {
    const cases: [WarcraftLogs, RegExp][] = [
      [problem('You do not have permission to view this report.'), /private.*Unlisted/],
      [problem('This report does not exist.'), /no report at that link/],
      [problem('This report has been archived.'), /archived/],
      [site(null), /no report at that link/],
      [site({ ...REPORT, fights: [] }), /no bosses/],
      [failing(429, 'slow down'), /too many requests/],
      [failing(500, 'oops'), /error 500/],
      [failing(200, '<html>'), /can’t read/],
      [() => Promise.reject(new Error('timeout')), /did not answer/],
    ];
    for (const [call, words] of cases) await expect(read(call)).rejects.toThrow(words);
  });
});

describe('the key', () => {
  const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });

  it('is needed in both halves', () => {
    expect(connectWarcraftLogs('id', '')).toBeNull();
    expect(connectWarcraftLogs(undefined, 'secret')).toBeNull();
  });

  it('signs in once, and again when Warcraft Logs says so', async () => {
    const answers = [
      reply(200, { access_token: 'one', expires_in: 3600 }),
      reply(200, { ok: 1 }),
      reply(401, {}),
      reply(200, { access_token: 'two', expires_in: 3600 }),
      reply(200, { ok: 2 }),
    ];
    const send = vi.fn(async (_url: string, _init: RequestInit) => answers.shift() as Response);
    const call = connectWarcraftLogs('id', 'secret', send as unknown as typeof fetch);
    expect((await call?.('forever', 'q', {}))?.text).toBe('{"ok":1}');
    expect((await call?.('www', 'q', {}))?.text).toBe('{"ok":2}');
    expect(send.mock.calls.map(([url]) => url)).toEqual([
      'https://www.warcraftlogs.com/oauth/token',
      'https://forever.warcraftlogs.com/api/v2/client',
      'https://www.warcraftlogs.com/api/v2/client',
      'https://www.warcraftlogs.com/oauth/token',
      'https://www.warcraftlogs.com/api/v2/client',
    ]);
    // The secret itself only ever goes to the sign-in address.
    expect(JSON.stringify(send.mock.calls[1])).toContain('Bearer one');
    expect(JSON.stringify(send.mock.calls[1])).not.toContain('Basic');
  });

  it('says when it is wrong', async () => {
    const send = (async () => reply(401, { error: 'invalid_client' })) as typeof fetch;
    const call = connectWarcraftLogs('id', 'secret', send);
    await expect(call?.('www', 'q', {})).rejects.toThrow(/did not accept the key/);
  });
});
