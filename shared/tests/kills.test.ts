import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type BossKill, type NightView, readKills, readLoot, whoWasSeen } from '../src/index.ts';
import { raid, reserve } from './people.ts';

type View = Parameters<typeof whoWasSeen>[2];

const person = (id: string, name: string) => ({
  id,
  name,
  className: null,
  spec: null,
  role: null,
  status: 'going' as const,
  order: 0,
});
const raids = [raid('hyjal-summit', 'r1'), raid('hyjal-summit', 'r2')];
const start = raids[0]?.startTime ?? '';
const night: NightView['night'] = {
  id: 'n-123',
  title: 'Test',
  startTime: start,
  eventId: null,
  status: 'locked',
  raids,
};
const view = (more: Partial<View> = {}): View => ({
  night,
  signups: [
    person('dana', 'Dana'),
    person('moro', 'Moro'),
    person('sela', 'Hexer'),
    person('tarn', 'Tarn Oxblood'),
  ],
  gone: [],
  rosters: {
    slots: {
      r1: ['dana', 'moro', 'sela'].map((id) => ({ id, pinned: false })),
      r2: [{ id: 'tarn', pinned: false }],
    },
    benched: [],
  },
  sheets: [
    {
      id: 's',
      reserves: [{ ...reserve(5), character: 'Moro Dawnhoof', playerId: 'moro' }],
      refreshedAt: null,
      source: null,
      error: null,
    },
  ],
  matches: {},
  characters: { sela: 'Sela Ashwind' },
  ...more,
});
const kill = (...names: string[]): BossKill => ({ at: start, boss: 'Example Boss', names });

describe('who the addon saw at boss kills', () => {
  it('knows people by saved name, reserve, signup name and first name', () => {
    const kills = [
      kill('Dana Reed', 'Moro Dawnhoof'),
      kill('Dana Reed', 'sela ashwind', 'Tarn Oxblood'),
    ];
    const seen = whoWasSeen(kills, 'r1', view(), []);
    expect(seen.came.sort()).toEqual(['dana', 'moro', 'sela', 'tarn']);
    expect(seen).toMatchObject({ missed: [], unsure: [], strangers: [] });
  });

  it('clears who was replaced, and names a stand-in nobody knows', () => {
    const seen = whoWasSeen([kill('Dana Reed', 'Moro Dawnhoof', 'Kev Stone')], 'r1', view(), []);
    expect(seen).toMatchObject({ missed: ['sela'], unsure: [], strangers: ['Kev Stone'] });
    const kev = { ...person('kev', 'Kev'), character: 'Kev Stone' };
    const known = whoWasSeen([kill('Moro Dawnhoof', 'Kev Stone')], 'r1', view(), [kev]);
    expect(known.came).toEqual(['moro', 'kev']);
    expect(known.missed).toEqual(['dana', 'sela']);
  });

  it('leaves someone alone who may be one of the strangers', () => {
    const seen = whoWasSeen([kill('Moro Dawnhoof', 'Kev Stone')], 'r1', view(), []);
    expect(seen).toMatchObject({ missed: ['sela'], unsure: ['dana'], strangers: ['Kev Stone'] });
  });

  it('never guesses between two people with one first name', () => {
    const twins = whoWasSeen([kill('Dana Reed', 'Dana Stone')], 'r1', view(), []);
    expect(twins.strangers).toEqual(['Dana Reed', 'Dana Stone']);
    // Moro's full name is known, so this is someone else.
    expect(whoWasSeen([kill('Moro Stone')], 'r1', view(), []).strangers).toEqual(['Moro Stone']);
  });
});

describe('the boss kills in the text of the addon', () => {
  const sample = readFileSync(new URL('./loot-sample.txt', import.meta.url), 'utf8');
  const at = Date.parse(start) / 1000;
  const text = (nightId: string, number: number, time = at) =>
    `LASTCALL-LOOT;1\nfor;${nightId};${number}\nkill;${time};Example Boss;Dana Reed;\nend;3`;

  it('are read next to the loot', async () => {
    expect((await readLoot(sample)).kills).toEqual([
      {
        at: new Date(1799201000_000).toISOString(),
        boss: 'Example Boss',
        names: ['Dana Reed', 'Moro Dawnhoof'],
      },
    ]);
    expect(readKills(text('n-123', 2), night)).toMatchObject({
      raid: { id: 'r2' },
      kills: [{ names: ['Dana Reed'] }],
    });
  });

  it('are refused for another night, another day or without any', () => {
    expect(() => readKills('hello', night)).toThrow('not from the guild’s addon');
    expect(() => readKills(text('n-9', 1), night)).toThrow('another raid night');
    expect(() => readKills(text('n-123', 3), night)).toThrow('another raid night');
    expect(() => readKills(text('n-123', 1, at + 7 * 86_400), night)).toThrow('no boss kill');
    expect(() => readKills('LASTCALL-LOOT;1\nfor;n-123;1\nend;2', night)).toThrow('no boss kill');
  });
});
