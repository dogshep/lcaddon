import { describe, expect, it } from 'vitest';
import {
  ALL_SPECS,
  CONSUME_OF_SPELL,
  type Consume,
  checkConsumes,
  consumeItems,
  consumesFor,
  type FoundFight,
  type FoundLog,
  type FoundRaider,
  heldAt,
  spellOf,
  WELL_FED,
} from '../src/index.ts';

const spells = (...names: Consume[]) => names.map(spellOf);
const FURY_BEST = spells(
  'Flask of Natural Aggression',
  'Elixir of the Mongoose',
  'Juju Power',
  'Juju Might',
  'Elixir of the Phalanx',
);
const STONE = 1643;
const AT = Date.UTC(2027, 0, 6, 1);

const raider = (who: number, more: Partial<FoundRaider> = {}): FoundRaider => ({
  who,
  spec: 'Fury',
  pull: [...FURY_BEST, WELL_FED],
  later: spells('Mighty Rage Potion'),
  listed: true,
  weapon: [STONE],
  ...more,
});
const fight = (raiders: FoundRaider[], more: Partial<FoundFight> = {}): FoundFight => ({
  boss: 'Test Boss',
  at: AT,
  kill: true,
  typeId: 'hyjal-summit',
  raiders,
  ...more,
});
/** Aldo is always prepared, so the log is known to record everything. */
const log = (fights: FoundFight[], more: Partial<FoundLog> = {}) => ({
  id: 'a',
  readAt: '',
  uploading: false,
  title: 'Raid 1',
  raiders: ['Aldo', 'Bree', 'Cato'].map((name) => ({ name, className: 'Warrior' })),
  fights,
  ...more,
});
const check = (
  fights: FoundFight[],
  { wipes = false, picked = {}, planned = {}, ...more }: Record<string, unknown> = {},
) =>
  checkConsumes(
    {
      logs: [log(fights, more)],
      picked: picked as Record<string, string>,
      planned: planned as Record<string, string>,
    },
    wipes as boolean,
  );
const resultOf = (report: ReturnType<typeof check>, name: string, consume: string) =>
  report.raiders.find((r) => r.name === name)?.fights[0]?.checks.find((c) => c.name === consume);
/** Bree beside a prepared Aldo. */
const bree = (more: Partial<FoundRaider>, on: Partial<FoundFight> = {}) =>
  check([fight([raider(0), raider(1, more)], on)]);

describe('the lists', () => {
  it('has an item number and icon for everything it recommends', () => {
    for (const { className, spec } of ALL_SPECS) {
      const list = consumesFor(className, spec);
      if (!list) continue;
      const groups = [...list.elixirs, ...list.second, ...list.optional].flatMap((g) => g.any);
      for (const name of [...list.flask, ...list.food, ...list.weapon, ...list.potion, ...groups]) {
        expect(consumeItems(name)).toEqual([
          { name, item: { id: expect.any(Number), icon: expect.stringMatching(/^[a-z0-9_-]+$/) } },
        ]);
      }
    }
  });

  it('names both items when a log can’t tell them apart', () => {
    const both = CONSUME_OF_SPELL.get(spellOf('Winterfall Firewater'))?.name ?? '';
    expect(consumeItems(both).map((x) => x.item?.id)).toEqual([246948, 12820]);
    expect(consumeItems('Food')).toEqual([{ name: 'Food', item: null }]);
  });

  it('has one for every spec in the planner', () => {
    for (const { className, spec } of ALL_SPECS) {
      const list = consumesFor(className, spec);
      expect([className, spec, list?.elixirs.length]).not.toContain(undefined);
      expect(list?.elixirs.length).toBeGreaterThan(0);
      expect(list?.food.length).toBeGreaterThan(0);
      expect(list?.weapon.length).toBeGreaterThan(0);
      expect(list?.potion.length).toBeGreaterThan(0);
    }
  });

  it('knows a spell for every item on them', () => {
    for (const { className, spec } of ALL_SPECS) {
      const list = consumesFor(className, spec);
      if (!list) continue;
      const groups = [...list.elixirs, ...list.second, ...list.optional].flatMap((g) => g.any);
      for (const item of [...list.flask, ...list.weapon, ...list.potion, ...groups]) {
        expect([item, CONSUME_OF_SPELL.has(spellOf(item))]).toEqual([item, true]);
      }
    }
  });
});

describe('checking a raid', () => {
  it('finds nothing to say about someone with everything', () => {
    const report = check([fight([raider(0)])]);
    expect(report).toMatchObject({ bosses: 1, required: [], easy: [] });
    expect(report.raiders[0]?.counts).toEqual({
      Flask: { had: 1, of: 1 },
      Food: { had: 1, of: 1 },
      Elixirs: { had: 1, of: 1 },
      Weapon: { had: 1, of: 1 },
      Potion: { had: 1, of: 1 },
    });
    // Optional ones only show in the details.
    expect(resultOf(report, 'Aldo', 'Dragonbreath Chili')).toMatchObject({
      label: 'optional',
      result: 'missing',
    });
  });

  it('groups people by what their spec should have brought', () => {
    const bare = { pull: [], later: [], weapon: [] };
    const report = check([
      fight([raider(0, bare), raider(1, { ...bare, spec: 'Arms' }), raider(2, bare)]),
    ]);
    const wants = report.required[0]?.wants.map((w) => [w.items, w.people.map((p) => p.name)]);
    expect(wants).toEqual([
      [['Flask of Natural Aggression'], ['Aldo', 'Cato']],
      [['Flask of the Titans'], ['Bree']],
    ]);
  });

  it('lists what is missing by label, with the number of bosses', () => {
    const bare = { pull: [], later: [], weapon: [] };
    const report = check([
      fight([raider(0), raider(1, bare)]),
      fight([raider(0), raider(1, bare)], { boss: 'Other Boss', at: AT + 2_000_000 }),
    ]);
    expect(report.required.map((g) => g.name)).toEqual([
      'Flask',
      'Food',
      'Agility elixir',
      'Attack power elixir',
      'Strength elixir',
    ]);
    expect(report.required[0]?.wants).toEqual([
      {
        items: ['Flask of Natural Aggression'],
        people: [{ name: 'Bree', className: 'Warrior', bosses: 2 }],
      },
    ]);
    expect(report.easy.map((g) => g.name)).toEqual([
      'Health elixir',
      'Potion',
      'Weapon oil or stone',
    ]);
  });

  it('counts a cheaper version and names it', () => {
    const pull = [WELL_FED, ...spells('Flask of Natural Aggression', 'Elixir of Greater Agility')];
    expect(resultOf(bree({ pull }), 'Bree', 'Agility elixir')).toMatchObject({
      result: 'had',
      had: ['Elixir of Greater Agility'],
    });
  });

  it('says a different flask or potion is different, not missing', () => {
    const report = bree({
      pull: [...FURY_BEST.slice(1), WELL_FED, spellOf('Flask of Supreme Power')],
      later: spells('Major Healing Potion'),
      weapon: [9999],
    });
    expect(resultOf(report, 'Bree', 'Flask')?.result).toBe('other');
    expect(resultOf(report, 'Bree', 'Potion')?.result).toBe('other');
    expect(resultOf(report, 'Bree', 'Weapon oil or stone')?.result).toBe('other');
    expect(report).toMatchObject({ required: [], easy: [] });
  });

  it('says a Natural flask does nothing in Onyxia’s Lair, where Titans counts', () => {
    const report = bree(
      { pull: [...FURY_BEST.slice(1), WELL_FED, spellOf('Flask of the Titans')] },
      { typeId: 'onyxias-lair' },
    );
    expect(resultOf(report, 'Aldo', 'Flask')?.result).toBe('useless');
    expect(resultOf(report, 'Bree', 'Flask')).toMatchObject({
      result: 'had',
      wanted: ['Flask of the Titans'],
    });
    expect(report.required).toMatchObject([
      {
        name: 'Flask that does nothing in that raid',
        wants: [{ items: ['Flask of the Titans'], people: [{ name: 'Aldo' }] }],
      },
    ]);
    expect(report.raiders[0]?.counts.Flask).toEqual({ had: 0, of: 1 });
  });

  it('counts a buff from after the pull, and says so', () => {
    const report = bree({ pull: [...FURY_BEST.slice(1), WELL_FED], later: [FURY_BEST[0] ?? 0] });
    expect(resultOf(report, 'Bree', 'Flask')?.result).toBe('late');
    expect(report.required).toEqual([]);
  });

  it('leaves out wipes until asked', () => {
    const fights = [
      fight([raider(0)]),
      fight([raider(0, { pull: [] })], { kill: false, at: AT + 5_000_000 }),
    ];
    expect(check(fights).required).toEqual([]);
    expect(check(fights)).toMatchObject({ bosses: 1, wipes: 1 });
    expect(check(fights, { wipes: true }).raiders[0]?.counts.Flask).toEqual({ had: 1, of: 2 });
  });

  it('counts someone only for the bosses they were in', () => {
    const report = check([
      fight([raider(0), raider(1)]),
      fight([raider(0)], { boss: 'Other Boss', at: AT + 2_000_000 }),
    ]);
    expect(report.raiders.map((r) => r.counts.Flask?.of)).toEqual([2, 1]);
  });

  it('counts a boss once when two people logged the same raid', () => {
    const fights = [fight([raider(0)])];
    const twice = [log(fights), log(fights, { title: 'Copy' })];
    const other = log(fights, { raiders: [{ name: 'Dune', className: 'Warrior' }] });
    const count = (logs: typeof twice) =>
      checkConsumes({ logs, picked: {}, planned: {} }, false).bosses;
    expect(count(twice)).toBe(1);
    expect(count([log(fights), other])).toBe(2);
  });
});

describe('what a log can’t tell', () => {
  it('never calls it missing', () => {
    // Nobody ate, used a potion or has anything on a weapon, and there is no list of buffs.
    const silent = { pull: [], later: [], listed: false, weapon: null };
    const report = check([fight([raider(0, silent)])]);
    expect(report).toMatchObject({ required: [], easy: [] });
    expect(Object.values(report.raiders[0]?.counts ?? {})).toEqual([null, null, null, null, null]);
  });

  it('still trusts a list of buffs when only food, potions and weapons are never there', () => {
    const report = check([fight([raider(0, { pull: [], later: [], weapon: [] })])]);
    expect(report.required.map((g) => g.name)).toEqual([
      'Flask',
      'Agility elixir',
      'Attack power elixir',
      'Strength elixir',
    ]);
    expect(report.easy.map((g) => g.name)).toEqual(['Health elixir']);
  });

  it('never calls an elixir missing that the game leaves out of its list', () => {
    const holy = (pull: number[], at = AT) =>
      check([fight([raider(0, { spec: 'Holy', pull: [...pull, WELL_FED] })], { at })], {
        raiders: [{ name: 'Aldo', className: 'Priest' }],
      });
    const wisdom = spellOf('Flask of Distilled Wisdom');
    const without = holy([wisdom]);
    expect(resultOf(without, 'Aldo', "Greater Cleric's Elixir")?.result).toBe('unknown');
    expect(resultOf(without, 'Aldo', 'Mana regeneration elixir')?.result).toBe('unknown');
    expect(without.required).toEqual([]);
    expect(without.raiders[0]?.counts.Elixirs).toBeNull();
    const withOne = holy([wisdom, spellOf("Greater Cleric's Elixir")]);
    expect(resultOf(withOne, 'Aldo', "Greater Cleric's Elixir")?.result).toBe('had');
  });

  it('knows that the game listed fewer consumes until 2026-12-17', () => {
    const early = check([fight([raider(0, { pull: [] })], { at: Date.UTC(2026, 11, 15) })]);
    expect(resultOf(early, 'Aldo', 'Flask')?.result).toBe('unknown');
    expect(resultOf(early, 'Aldo', 'Health elixir')?.result).toBe('unknown');
    expect(resultOf(early, 'Aldo', 'Agility elixir')?.result).toBe('missing');
  });

  it('follows a buff until it ends or runs out', () => {
    const spell = spellOf('Greater Mageblood Elixir');
    const hour = 3_600_000;
    const drunk = { spell, at: 1000, on: true };
    expect(heldAt([drunk], 1000 + hour - 1)).toEqual([spell]);
    expect(heldAt([drunk], 1000 + hour)).toEqual([]);
    expect(heldAt([drunk, { ...drunk, at: 2000 }], 1000 + hour)).toEqual([spell]);
    expect(heldAt([drunk, { ...drunk, at: 2000, on: false }], 3000)).toEqual([]);
    expect(heldAt([drunk], 500)).toEqual([]);
  });
});

describe('the same raid from two logs', () => {
  it('counts each boss once, with what either of them saw', () => {
    const mageblood = spellOf('Greater Mageblood Elixir');
    const one = log([fight([raider(0, { pull: [WELL_FED] })])]);
    const two = log([
      fight([raider(0, { pull: [mageblood], later: [WELL_FED] })], { at: AT + 2000 }),
    ]);
    const report = checkConsumes({ logs: [one, two], picked: {}, planned: {} }, false);
    expect(report.bosses).toBe(1);
    expect(report.raiders[0]?.fights[0]?.also).toContain('Greater Mageblood Elixir');
  });
});

describe('mana potions and runes', () => {
  const [potion, weak, rune] = [spellOf('Major Mana Potion'), 17530, spellOf('Dark Rune')];
  const raiders = [
    { name: 'Finn', className: 'Mage' },
    { name: 'Gwen', className: 'Druid' },
    { name: 'Hank', className: 'Rogue' },
  ];
  const totals = (...logs: Partial<FoundLog>[]) =>
    checkConsumes(
      { logs: logs.map((more) => log([], { raiders, ...more })), picked: {}, planned: {} },
      false,
    ).mana;

  it('adds them up for bosses and trash, and leaves out who has no mana', () => {
    const mana = [
      { who: 0, spell: potion, at: AT, boss: true },
      { who: 0, spell: weak, at: AT + 130_000, boss: true },
      { who: 0, spell: potion, at: AT + 400_000, boss: false },
      { who: 1, spell: rune, at: AT, boss: false },
    ];
    const found = totals({ mana });
    const none = { boss: 0, trash: 0 };
    expect(found?.raiders).toEqual([
      {
        ...raiders[0],
        counts: {
          'Mana potions': { boss: 2, trash: 1 },
          'Dark Runes': none,
          'Demonic Runes': none,
        },
      },
      {
        ...raiders[1],
        counts: {
          'Mana potions': none,
          'Dark Runes': { boss: 0, trash: 1 },
          'Demonic Runes': none,
        },
      },
    ]);
    expect(found?.all['Mana potions']).toEqual({ boss: 2, trash: 1 });
    expect(found?.partial).toBe(false);
  });

  it('counts one that is in two logs once, and says when a log has none of them', () => {
    const use = { who: 0, spell: potion, at: AT, boss: true };
    const twice = totals({ mana: [use] }, { mana: [{ ...use, at: AT + 3000 }] });
    expect(twice?.all['Mana potions']).toEqual({ boss: 1, trash: 0 });
    expect(totals({ mana: [use] }, {})?.partial).toBe(true);
    expect(totals({})).toBeNull();
  });
});

describe('whose list to use', () => {
  const specs = (report: ReturnType<typeof check>) =>
    report.raiders.map((r) => [r.name, r.spec, r.fights.map((f) => f.spec).join()]);

  it('uses the spec of each boss', () => {
    const report = check([
      fight([raider(0)]),
      fight([raider(0, { spec: 'Protection' })], { at: AT + 2_000_000 }),
    ]);
    expect(specs(report)).toEqual([['Aldo', 'Protection', 'Fury,Protection']]);
  });

  it('asks only for flask and food without a spec', () => {
    const report = bree({ spec: null, pull: [], later: [], weapon: [] });
    expect(report.raiders[1]?.fights[0]?.checks.map((c) => [c.name, c.result])).toEqual([
      // Any flask would do, and the game leaves one out of its list.
      ['Flask', 'unknown'],
      ['Food', 'missing'],
    ]);
    expect(report.easy).toEqual([]);
    expect(report.raiders[1]?.counts.Elixirs).toBeNull();
  });

  it('takes the signup when the log has no spec, and an officer’s choice over both', () => {
    const fights = [fight([raider(0, { spec: null }), raider(1), raider(2)])];
    const report = check(fights, {
      planned: { Aldo: 'Arms', Bree: 'Arms' },
      picked: { Cato: 'Protection' },
    });
    expect(specs(report)).toEqual([
      ['Aldo', 'Arms', 'Arms'],
      ['Bree', 'Fury', 'Fury'],
      ['Cato', 'Protection', 'Protection'],
    ]);
  });

  it('believes the signup for specs a log can’t tell apart', () => {
    const raiders = [
      { name: 'Smith', className: 'Priest' },
      { name: 'Paws', className: 'Druid' },
      { name: 'Leaf', className: 'Druid' },
      { name: 'Beast', className: 'Hunter' },
    ];
    const report = check(
      [
        fight(
          ['Holy', 'Feral', 'Balance', 'BeastMastery'].map((spec, who) => raider(who, { spec })),
        ),
      ],
      { raiders, planned: { Smith: 'Smite', Paws: 'Guardian', Leaf: 'Feral' } },
    );
    expect(specs(report).map((x) => x.slice(0, 2))).toEqual([
      ['Beast', 'Beast Mastery'],
      ['Leaf', 'Balance'],
      ['Paws', 'Guardian'],
      ['Smith', 'Smite'],
    ]);
  });
});
