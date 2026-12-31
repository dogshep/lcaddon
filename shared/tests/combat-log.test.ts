import { describe, expect, it } from 'vitest';
import { checkConsumes, combatLogReader, type FoundLog, spellOf, WELL_FED } from '../src/index.ts';
import * as log from './sample-log.ts';

const AT = Date.UTC(2027, 0, 6, 1);
const MINUTE = 60_000;
const [MAGEBLOOD, MONGOOSE, RAGE] = [
  spellOf('Greater Mageblood Elixir'),
  spellOf('Elixir of the Mongoose'),
  spellOf('Mighty Rage Potion'),
];
const read = (lines: string[]) => {
  const reader = combatLogReader();
  for (const line of lines) reader.add(line);
  return reader.raids();
};
/** One mage on one boss, with these lines before the pull and during the fight. */
const mage = (before: string[], during: string[] = [], listed = [MONGOOSE]) =>
  read([
    ...before,
    log.pulled(AT, 'Boss', 1),
    log.person(AT, 1, 1482, listed),
    ...during,
    log.ended(AT + MINUTE, 'Boss', true),
  ])[0]?.log.fights[0]?.raiders[0];

describe('reading a combat log file', () => {
  it('finds the same as a report', () => {
    const [raid, ...others] = read(log.sampleFile(AT).split('\n'));
    expect(others).toEqual([]);
    expect(raid?.start).toBe('2027-01-06T01:00:00.000Z');
    expect(raid?.log).toEqual({
      title: 'Hyjal Summit',
      file: true,
      mana: [],
      raiders: [
        { name: 'Aldo Tankard', className: 'Warrior' },
        { name: 'Bree Holy', className: 'Priest' },
      ],
      fights: [
        {
          boss: 'Bandalar, Test Guardian',
          at: AT,
          kill: true,
          typeId: 'hyjal-summit',
          raiders: [
            {
              who: 0,
              spec: 'Fury',
              pull: [spellOf('Flask of Natural Aggression'), MONGOOSE, WELL_FED],
              later: [RAGE],
              listed: true,
              weapon: [1643],
            },
            {
              who: 1,
              spec: 'Holy',
              pull: [spellOf('Elixir of the Owl'), WELL_FED, spellOf("Greater Cleric's Elixir")],
              later: [],
              listed: true,
              weapon: [],
            },
          ],
        },
      ],
    });
  });

  it('counts an elixir the game leaves out, from when it was drunk until it ends', () => {
    const drink = (at: number) => log.buff(at, 'APPLIED', 1, 'Finn-Frost', MAGEBLOOD);
    const lost = log.buff(AT - MINUTE, 'REMOVED', 1, 'Finn-Frost', MAGEBLOOD);
    const had = [MONGOOSE, MAGEBLOOD];
    expect(mage([drink(AT - 50 * MINUTE)])?.pull).toEqual(had);
    // It runs out after an hour, and dying ends it.
    expect(mage([drink(AT - 61 * MINUTE)])?.pull).toEqual([MONGOOSE]);
    expect(mage([drink(AT - 5 * MINUTE), lost])?.pull).toEqual([MONGOOSE]);
    const renewed = log.buff(AT - 5 * MINUTE, 'REFRESH', 1, 'Finn-Frost', MAGEBLOOD);
    expect(mage([drink(AT - 61 * MINUTE), renewed])?.pull).toEqual(had);
  });

  it('tells a potion before the pull from one in the fight', () => {
    const ends = log.buff(AT + 5000, 'REMOVED', 1, 'Finn-Frost', RAGE);
    const starts = log.buff(AT + 3000, 'APPLIED', 1, 'Finn-Frost', RAGE);
    expect(mage([], [ends])).toMatchObject({ pull: [MONGOOSE, RAGE], later: [] });
    expect(mage([], [starts, ends])).toMatchObject({ pull: [MONGOOSE], later: [RAGE] });
  });

  it('takes the spec from what they cast, on that boss or else that night', () => {
    const fight = (at: number, casts: string[]) => [
      log.pulled(at, 'Boss', 1),
      log.person(at, 1, 1491, [MONGOOSE]),
      ...casts,
      log.ended(at + MINUTE, 'Boss', true),
    ];
    const hit = (at: number, name: string) => log.cast(at, 1, 'Aldo-Tankard', 1, name);
    const second = AT + 10 * MINUTE;
    const [raid] = read([
      ...fight(AT, [hit(AT, 'Shield Slam'), hit(AT, 'Shield Slam')]),
      ...fight(second, [hit(second, 'Bloodthirst')]),
      ...fight(AT + 20 * MINUTE, []),
    ]);
    expect(raid?.log.fights.map((f) => f.raiders[0]?.spec)).toEqual([
      'Protection',
      'Fury',
      'Protection',
    ]);
  });

  it('keeps raids apart by place and by a long break, newest first', () => {
    const fight = (at: number, place: number) => [
      log.pulled(at, 'Boss', place),
      log.person(at, 1, 1482, [MONGOOSE]),
      log.ended(at + MINUTE, 'Boss', false),
    ];
    const raids = read([
      log.zone(AT, 249, "Onyxia's Lair"),
      ...fight(AT, 249),
      log.zone(AT + 5 * MINUTE, 2981, 'Hyjal Summit'),
      // A part of the raid has its own name.
      log.zone(AT + 6 * MINUTE, 2981, 'The Rootspire'),
      ...fight(AT + 10 * MINUTE, 2981),
      ...fight(AT + 20 * MINUTE, 2981),
      ...fight(AT + 200 * MINUTE, 2981),
    ]);
    expect(raids.map((r) => [r.log.title, r.log.fights.length])).toEqual([
      ['Hyjal Summit', 1],
      ['Hyjal Summit', 2],
      ["Onyxia's Lair", 1],
    ]);
    expect(raids[2]?.log.fights[0]).toMatchObject({ kill: false, typeId: 'onyxias-lair' });
  });

  it('counts mana potions and runes on bosses and on trash, in the raid they belong to', () => {
    const [potion, rune] = [spellOf('Major Mana Potion'), spellOf('Demonic Rune')];
    const drink = (at: number, n = 1, spell = potion) =>
      log.cast(at, n, n === 1 ? 'Finn-Frost' : 'Gwen-Leaf', spell, 'Restore Mana');
    const boss = (at: number, place: number, during: string[] = []) => [
      log.pulled(at, 'Boss', place),
      log.person(at, 1, 1482, [MONGOOSE]),
      ...during,
      log.ended(at + MINUTE, 'Boss', true),
    ];
    const [hyjal, onyxia] = read([
      log.zone(AT, 249, "Onyxia's Lair"),
      ...boss(AT, 249, [drink(AT + 1000)]),
      log.zone(AT + 2 * MINUTE, 1, 'Orgrimmar'),
      drink(AT + 3 * MINUTE),
      log.zone(AT + 5 * MINUTE, 2981, 'Hyjal Summit'),
      drink(AT + 6 * MINUTE),
      ...boss(AT + 10 * MINUTE, 2981, [drink(AT + 10 * MINUTE + 1, 1, rune)]),
      // Someone who left before the first boss still used one.
      drink(AT + 12 * MINUTE, 2),
    ]);
    expect(onyxia?.log.mana).toEqual([{ who: 0, spell: potion, at: AT + 1000, boss: true }]);
    expect(hyjal?.log.mana).toEqual([
      { who: 0, spell: potion, at: AT + 6 * MINUTE, boss: false },
      { who: 0, spell: rune, at: AT + 10 * MINUTE + 1, boss: true },
      { who: 1, spell: potion, at: AT + 12 * MINUTE, boss: false },
    ]);
    expect(hyjal?.log.raiders[1]).toEqual({ name: 'Gwen Leaf', className: '' });
  });

  it('keeps both weapons and skips what it can’t read', () => {
    const [raid] = read([
      '',
      'not a combat log',
      '12/29  ENCOUNTER_START,1',
      log.line(AT, 'SOMETHING_NEW,1,"a'),
      log.pulled(AT, 'Boss', 1),
      log.person(AT, 1, 1488, [MONGOOSE], [2506, 1643]),
      log.person(AT, 2, 9999, []),
      log.line(AT, 'SPELL_AURA_APPLIED,Play'),
    ]);
    expect(raid?.log.title).toBe('Raid');
    expect(raid?.log.raiders[1]).toEqual({ name: 'Unknown', className: '' });
    expect(raid?.log.fights[0]?.raiders).toMatchObject([
      { weapon: [2506, 1643], listed: true },
      { weapon: [], listed: false },
    ]);
    expect(read(['nothing', 'here'])).toEqual([]);
  });
});

describe('results from a file', () => {
  const file = read(log.sampleFile(AT).split('\n'))[0]?.log as FoundLog;
  const saved = (found: FoundLog) => ({ id: found.title, readAt: '', uploading: false, ...found });

  it('counts a boss once when a report has it under another name', () => {
    const report = {
      ...file,
      file: false,
      title: 'Report',
      fights: file.fights.map((f) => ({ ...f, boss: 'Its other name', at: f.at + 700 })),
    };
    const logs = [saved(report), saved(file)];
    expect(checkConsumes({ logs, picked: {}, planned: {} }, false).bosses).toBe(1);
  });

  it('believes a signup over the spec it worked out, and an officer over both', () => {
    const spec = (more: object) =>
      checkConsumes({ logs: [saved(file)], picked: {}, planned: {}, ...more }, false).raiders[0]
        ?.spec;
    const planned = { 'Aldo Tankard': 'Arms' };
    expect(spec({})).toBe('Fury');
    expect(spec({ planned })).toBe('Arms');
    expect(spec({ planned, picked: { 'Aldo Tankard': 'Protection' } })).toBe('Protection');
  });
});
