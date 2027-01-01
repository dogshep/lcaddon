import { RAID_HELPER_SPECS } from './game-data/classes.ts';
import {
  CONSUME_OF_SPELL,
  type Consume,
  type ConsumeGroup,
  type ConsumeKind,
  consumesFor,
  LEFT_OUT,
  MANA_KIND_OF,
  type ManaKind,
  NATURAL_FLASK_RAIDS,
  NATURAL_FLASKS,
  type SpecConsumes,
  spellOf,
  WEAPON_ENCHANTS,
} from './game-data/consumes.ts';

/** What one raider had on one boss. Spells are only those the consume lists know. */
export interface FoundRaider {
  /** Where they are in the log's list of raiders. */
  who: number;
  /** As the log says it, or null if it doesn't. */
  spec: string | null;
  /** Buffs they had when the boss was pulled. */
  pull: number[];
  /** Buffs and casts that came during the fight. */
  later: number[];
  /** The log lists their buffs at the pull, so what isn't there was missing. */
  listed: boolean;
  /** What is on their weapons, or null if the log has nothing about their gear. */
  weapon: number[] | null;
}

export interface FoundFight {
  boss: string;
  /** In milliseconds since 1970. */
  at: number;
  kill: boolean;
  /** The kind of raid, or null if the planner doesn't know it. */
  typeId: string | null;
  raiders: FoundRaider[];
}

/** One mana potion or rune, at any time in the raid. */
export interface ManaUse {
  who: number;
  spell: number;
  /** In milliseconds since 1970. */
  at: number;
  /** During a boss, also on a wipe. Otherwise it was on trash. */
  boss: boolean;
}

/** Everything the site keeps of one report. */
export interface FoundLog {
  title: string;
  /** Read from a combat log file. Its specs are only worked out from what people cast. */
  file?: boolean;
  raiders: { name: string; className: string }[];
  fights: FoundFight[];
  /** Missing if the log was read before these were counted. */
  mana?: ManaUse[];
}

export interface ConsumeNight {
  id: string;
  title: string;
  startTime: string;
  logs: (FoundLog & { id: string; readAt: string; uploading: boolean })[];
  /** Specs an officer picked, by the name in the log. They win over the log. */
  picked: Record<string, string>;
  /** Specs from the signups, for people whose in-game name is known. */
  planned: Record<string, string>;
  /** Null for everyone else, because a report's link and the night's page are the officers'. */
  officer: { version: string | null; links: string[] } | null;
  /** The Warcraft Logs reports, only sent to reviewers. Officers get them under `officer`. */
  reportLinks?: string[];
  /** The report was saved without a raid night. */
  own: boolean;
}

export interface ConsumeNights {
  nights: {
    id: string;
    title: string;
    startTime: string;
    reports: number;
    own: boolean;
    /** Tells apart two results without a raid night that have the same name and date. */
    from?: 'report' | 'log file';
  }[];
  /** False while the site has no Warcraft Logs key. */
  ready: boolean;
}

/** A report from another evening is only saved after an officer says it is right. */
export type SavedLogs =
  { otherDay: { title: string; at: string; link: string }[] } | { night: ConsumeNight };

export type ConsumeLabel = 'required' | 'easy' | 'optional';
/**
 * `other` is a flask or potion that isn't on the spec's list, and `useless` one that does nothing in
 * this raid. `unknown` means that the log can't tell, which is never the same as missing.
 */
export type ConsumeResult = 'had' | 'late' | 'other' | 'useless' | 'missing' | 'unknown';

export interface ConsumeCheck {
  name: string;
  kind: ConsumeKind;
  label: ConsumeLabel;
  result: ConsumeResult;
  /** What they had. */
  had: string[];
  /** What would have counted. Empty if anything does. */
  wanted: string[];
}

export interface CheckedFight {
  boss: string;
  kill: boolean;
  report: string;
  spec: string | null;
  checks: ConsumeCheck[];
  /** Everything else they used. */
  also: string[];
}

export const CONSUME_COLUMNS = ['Flask', 'Food', 'Elixirs', 'Weapon', 'Potion'] as const;
export type ConsumeColumn = (typeof CONSUME_COLUMNS)[number];

export interface CheckedRaider {
  name: string;
  className: string;
  spec: string | null;
  fights: CheckedFight[];
  /** On how many bosses they had it, or null if the log can't tell for any. */
  counts: Record<ConsumeColumn, { had: number; of: number } | null>;
}

export interface ConsumeGap {
  name: string;
  kind: ConsumeKind;
  /** Grouped by what would have counted, because specs differ. The most people come first. */
  wants: { items: string[]; people: { name: string; className: string; bosses: number }[] }[];
}

export type ManaCounts = Record<ManaKind, { boss: number; trash: number }>;

export interface ManaTotals {
  /** Everyone who used one or whose class has mana, by name. */
  raiders: { name: string; className: string; counts: ManaCounts }[];
  all: ManaCounts;
  /** Some logs were read before these were counted. */
  partial: boolean;
}

export interface ConsumeReport {
  bosses: number;
  wipes: number;
  raiders: CheckedRaider[];
  required: ConsumeGap[];
  easy: ConsumeGap[];
  /** Null if no log has them. */
  mana: ManaTotals | null;
}

/** A buff that started or ended, at any time in a log. */
export interface BuffChange {
  spell: number;
  at: number;
  on: boolean;
}

/** Which consumes the game leaves out of its list someone still had, from their changes in order. */
export function heldAt(changes: BuffChange[], at: number): number[] {
  const since = new Map<number, number>();
  for (const change of changes) {
    if (change.at >= at) break;
    if (change.on) since.set(change.spell, change.at);
    else since.delete(change.spell);
  }
  return [...since].flatMap(([spell, from]) =>
    at - from < (LEFT_OUT.get(spell)?.minutes ?? 0) * 60_000 ? [spell] : [],
  );
}

/** Whether not finding any of them proves that they were missing. */
const provesMissing = (person: FoundRaider, spells: Iterable<number>, at: number) =>
  person.listed && ![...spells].some((x) => at < (LEFT_OUT.get(x)?.until ?? 0));

const FLASK_BONUS = 'Flask that does nothing in that raid';

/** Logs may write "BeastMastery". */
const plain = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');

export const specNamed = (className: string, spec: string | null | undefined): string | null =>
  spec
    ? (Object.values(RAID_HELPER_SPECS).find(
        (x) => x.className === className && plain(x.spec) === plain(spec),
      )?.spec ?? null)
    : null;

const isMelee = (className: string, spec: string) =>
  Object.values(RAID_HELPER_SPECS).some(
    (x) => x.className === className && x.spec === spec && x.role === 'melee',
  );

/** These share a talent tree with another spec, so a log can only guess, and a signup knows. */
const UNSURE: Record<string, string[]> = { Priest: ['Smite'], Druid: ['Guardian', 'Feral'] };
/** What a log may say for them. */
const MIXED_UP: Record<string, string[]> = {
  Priest: ['Holy', 'Discipline'],
  Druid: ['Guardian', 'Feral'],
};

function specOf(
  className: string,
  log: string | null,
  guessed: boolean,
  picked?: string,
  planned?: string,
) {
  const fromPlan = specNamed(className, planned);
  const fromLog = specNamed(className, log);
  const planKnowsBetter =
    guessed ||
    (fromPlan !== null &&
      UNSURE[className]?.includes(fromPlan) &&
      fromLog !== null &&
      MIXED_UP[className]?.includes(fromLog));
  return (
    specNamed(className, picked) ??
    (planKnowsBetter ? (fromPlan ?? fromLog) : (fromLog ?? fromPlan))
  );
}

/** What a whole log records at all. A kind that nobody used can't be told apart from one it leaves out. */
interface Records {
  food: boolean;
  weapon: boolean;
  potion: boolean;
}

function recordsOf(log: FoundLog): Records {
  const people = log.fights.flatMap((f) => f.raiders);
  const seen = (kind: ConsumeKind) =>
    people.some((p) => [...p.pull, ...p.later].some((x) => CONSUME_OF_SPELL.get(x)?.kind === kind));
  return {
    food: seen('food'),
    potion: seen('potion'),
    weapon: people.some((p) => (p.weapon ?? []).length > 0),
  };
}

const nameOf = (spell: number) => CONSUME_OF_SPELL.get(spell)?.name ?? '';
const ofKind = (spells: number[], kind: ConsumeKind) =>
  spells.filter((x) => CONSUME_OF_SPELL.get(x)?.kind === kind);

function checkFlask(
  person: FoundRaider,
  list: SpecConsumes | null,
  { typeId, at }: Pick<FoundFight, 'typeId' | 'at'>,
  melee: boolean,
): ConsumeCheck {
  const works = !typeId || NATURAL_FLASK_RAIDS.includes(typeId);
  const natural = new Set(NATURAL_FLASKS.map(spellOf));
  const listed = list?.flask ?? [];
  // A melee's own flasks may all do nothing here, and then this one is the right choice.
  const wanted = [
    ...listed.filter((x) => works || !natural.has(spellOf(x))),
    ...(!works && melee && listed.length > 0 && !listed.includes('Flask of the Titans')
      ? (['Flask of the Titans'] as const)
      : []),
  ];
  const right = new Set(wanted.map(spellOf));
  const all = ofKind([...person.pull, ...person.later], 'flask');
  const useful = all.filter((x) => works || !natural.has(x));
  const good = useful.filter((x) => right.size === 0 || right.has(x));
  const result = (): ConsumeResult => {
    if (good.length > 0) return good.some((x) => person.pull.includes(x)) ? 'had' : 'late';
    if (useful.length > 0) return 'other';
    if (all.length > 0) return 'useless';
    // Without a list of its own, any flask would have counted.
    return provesMissing(person, right.size > 0 ? right : LEFT_OUT.keys(), at)
      ? 'missing'
      : 'unknown';
  };
  return {
    name: 'Flask',
    kind: 'flask',
    label: 'required',
    result: result(),
    had: all.map(nameOf),
    wanted,
  };
}

function checkGroup(
  person: FoundRaider,
  group: ConsumeGroup,
  label: ConsumeLabel,
  at: number,
): ConsumeCheck {
  const right = new Set(group.any.map(spellOf));
  const [pull, later] = [person.pull, person.later].map((x) => x.filter((id) => right.has(id)));
  const kind = CONSUME_OF_SPELL.get(spellOf(group.any[0] as Consume))?.kind ?? 'other';
  return {
    name: group.name,
    kind,
    label,
    result: pull?.length
      ? 'had'
      : later?.length
        ? 'late'
        : provesMissing(person, right, at)
          ? 'missing'
          : 'unknown',
    had: [...(pull ?? []), ...(later ?? [])].map(nameOf),
    wanted: group.any,
  };
}

function checkFood(person: FoundRaider, list: SpecConsumes | null, records: Records): ConsumeCheck {
  const [pull, later] = [ofKind(person.pull, 'food'), ofKind(person.later, 'food')];
  const none = person.listed && records.food ? 'missing' : 'unknown';
  return {
    name: 'Food',
    kind: 'food',
    label: 'required',
    result: pull.length > 0 ? 'had' : later.length > 0 ? 'late' : none,
    had: [...pull, ...later].map(nameOf),
    wanted: list?.food ?? [],
  };
}

function checkWeapon(person: FoundRaider, list: SpecConsumes, records: Records): ConsumeCheck {
  const on = person.weapon ?? [];
  const right = on.some((x) => list.weapon.includes(WEAPON_ENCHANTS[x] as Consume));
  return {
    name: 'Weapon oil or stone',
    kind: 'weapon',
    label: 'easy',
    result: right
      ? 'had'
      : on.length > 0
        ? 'other'
        : person.weapon && records.weapon
          ? 'missing'
          : 'unknown',
    had: on.map((x) => WEAPON_ENCHANTS[x] ?? 'Another weapon effect'),
    wanted: list.weapon,
  };
}

/** The first one can be drunk before the pull, so it counts from then on. */
function checkPotion(person: FoundRaider, list: SpecConsumes, records: Records): ConsumeCheck {
  const drunk = ofKind([...person.pull, ...person.later], 'potion');
  const right = new Set(list.potion.map(spellOf));
  return {
    name: 'Potion',
    kind: 'potion',
    label: 'easy',
    result: drunk.some((x) => right.has(x))
      ? 'had'
      : drunk.length > 0
        ? 'other'
        : records.potion
          ? 'missing'
          : 'unknown',
    had: drunk.map(nameOf),
    wanted: list.potion,
  };
}

function checkRaider(
  person: FoundRaider,
  className: string,
  spec: string | null,
  fight: Pick<FoundFight, 'typeId' | 'at'>,
  records: Records,
): Pick<CheckedFight, 'checks' | 'also'> {
  const list = consumesFor(className, spec);
  const melee = spec !== null && isMelee(className, spec);
  const checks = [checkFlask(person, list, fight, melee), checkFood(person, list, records)];
  if (list) {
    checks.push(
      ...list.elixirs.map((g) => checkGroup(person, g, 'required', fight.at)),
      checkWeapon(person, list, records),
      ...list.second.map((g) => checkGroup(person, g, 'easy', fight.at)),
      checkPotion(person, list, records),
      ...list.optional.map((g) => checkGroup(person, g, 'optional', fight.at)),
    );
  }
  const counted = new Set(checks.flatMap((c) => c.had));
  const also = [...person.pull, ...person.later].map(nameOf).filter((x) => x && !counted.has(x));
  return {
    checks: checks.map((c) => ({ ...c, had: [...new Set(c.had)] })),
    also: [...new Set(also)],
  };
}

/** Two people often log the same raid. Each boss counts once. A file may name a boss differently. */
const SAME_PULL_MS = 60_000;

function fightsOf(logs: FoundLog[]) {
  const kept: { log: FoundLog; fight: FoundFight }[] = [];
  for (const log of logs) {
    for (const fight of log.fights) {
      const next = { log, fight };
      const same = kept.find(
        (x) =>
          x.log !== log && Math.abs(x.fight.at - fight.at) < SAME_PULL_MS && sharesRaiders(x, next),
      );
      if (same) same.fight = together(same, next);
      else kept.push(next);
    }
  }
  return kept.sort((a, b) => a.fight.at - b.fight.at);
}

/** One log may know of a buff that the other can't, such as an elixir drunk before the pull. */
function together(
  a: { log: FoundLog; fight: FoundFight },
  b: { log: FoundLog; fight: FoundFight },
): FoundFight {
  const others = new Map(b.fight.raiders.map((p) => [b.log.raiders[p.who]?.name, p]));
  return {
    ...a.fight,
    raiders: a.fight.raiders.map((person) => {
      const other = others.get(a.log.raiders[person.who]?.name);
      if (!other) return person;
      const pull = [...new Set([...person.pull, ...other.pull])];
      return {
        ...person,
        pull,
        later: [...new Set([...person.later, ...other.later])].filter((x) => !pull.includes(x)),
        listed: person.listed || other.listed,
        weapon:
          person.weapon || other.weapon
            ? [...new Set([...(person.weapon ?? []), ...(other.weapon ?? [])])]
            : null,
      };
    }),
  };
}

/** Two raids can pull a boss in the same minute, but with other people. */
function sharesRaiders(
  a: { log: FoundLog; fight: FoundFight },
  b: { log: FoundLog; fight: FoundFight },
) {
  const names = (x: typeof a) => x.fight.raiders.flatMap((p) => x.log.raiders[p.who]?.name ?? []);
  const here = new Set(names(a));
  return names(b).some((name) => here.has(name));
}

const COLUMN_OF: Partial<Record<ConsumeKind, ConsumeColumn>> = {
  flask: 'Flask',
  food: 'Food',
  weapon: 'Weapon',
  potion: 'Potion',
};

function countsOf(fights: CheckedFight[]): CheckedRaider['counts'] {
  const count = (column: ConsumeColumn) => {
    const bosses = fights.flatMap((f) => {
      const checks = f.checks.filter((c) =>
        column === 'Elixirs'
          ? c.label === 'required' && !COLUMN_OF[c.kind]
          : COLUMN_OF[c.kind] === column && c.label !== 'optional',
      );
      // One that is surely missing decides it, even if the log can't tell about another.
      if (checks.some((c) => c.result === 'missing' || c.result === 'useless')) return [false];
      return checks.length === 0 || checks.some((c) => c.result === 'unknown') ? [] : [true];
    });
    return bosses.length === 0 ? null : { had: bosses.filter(Boolean).length, of: bosses.length };
  };
  return {
    Flask: count('Flask'),
    Food: count('Food'),
    Elixirs: count('Elixirs'),
    Weapon: count('Weapon'),
    Potion: count('Potion'),
  };
}

function gapsOf(raiders: CheckedRaider[], label: ConsumeLabel): ConsumeGap[] {
  type Wants = Map<string, { items: string[]; people: Map<CheckedRaider, number> }>;
  const gaps = new Map<string, { kind: ConsumeKind; wants: Wants }>();
  for (const raider of raiders) {
    for (const check of raider.fights.flatMap((f) => f.checks)) {
      if (check.label !== label) continue;
      if (check.result !== 'missing' && check.result !== 'useless') continue;
      const name = check.result === 'useless' ? FLASK_BONUS : check.name;
      const gap = gaps.get(name) ?? { kind: check.kind, wants: new Map() };
      const key = check.wanted.join();
      const want = gap.wants.get(key) ?? { items: check.wanted, people: new Map() };
      want.people.set(raider, (want.people.get(raider) ?? 0) + 1);
      gap.wants.set(key, want);
      gaps.set(name, gap);
    }
  }
  const first = ['Flask', FLASK_BONUS, 'Food'];
  const order = (gap: ConsumeGap) => (first.indexOf(gap.name) + 1 || first.length + 1) - 1;
  return [...gaps]
    .map(([name, { kind, wants }]) => ({
      name,
      kind,
      wants: [...wants.values()]
        .map(({ items, people }) => ({
          items,
          people: [...people]
            .map(([r, bosses]) => ({ name: r.name, className: r.className, bosses }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => b.people.length - a.people.length),
    }))
    .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

const noMana = (): ManaCounts => ({
  'Mana potions': { boss: 0, trash: 0 },
  'Dark Runes': { boss: 0, trash: 0 },
  'Demonic Runes': { boss: 0, trash: 0 },
});
const WITHOUT_MANA = ['Warrior', 'Rogue'];

function manaOf(logs: FoundLog[]): ManaTotals | null {
  const read = logs.filter((log) => log.mana);
  if (read.length === 0) return null;
  const raiders = new Map<string, ManaTotals['raiders'][number]>();
  const all = noMana();
  const counted: { log: FoundLog; name: string; use: ManaUse }[] = [];
  for (const log of read) {
    for (const { name, className } of log.raiders) {
      if (className && !WITHOUT_MANA.includes(className) && !raiders.has(name)) {
        raiders.set(name, { name, className, counts: noMana() });
      }
    }
    for (const use of log.mana ?? []) {
      const [who, kind] = [log.raiders[use.who], MANA_KIND_OF.get(use.spell)];
      if (!who || !kind) continue;
      // Nobody can use the same one twice in a minute, so this is the same one in another log.
      const twice = counted.some(
        (x) =>
          x.log !== log &&
          x.name === who.name &&
          x.use.spell === use.spell &&
          Math.abs(x.use.at - use.at) < SAME_PULL_MS,
      );
      if (twice) continue;
      counted.push({ log, name: who.name, use });
      const raider = raiders.get(who.name) ?? { ...who, counts: noMana() };
      raiders.set(who.name, raider);
      for (const counts of [raider.counts, all]) counts[kind][use.boss ? 'boss' : 'trash'] += 1;
    }
  }
  return {
    raiders: [...raiders.values()].sort((a, b) => a.name.localeCompare(b.name)),
    all,
    partial: read.length < logs.length,
  };
}

/** Compares what the logs show with each spec's list. */
export function checkConsumes(
  night: Pick<ConsumeNight, 'logs' | 'picked' | 'planned'>,
  wipes: boolean,
): ConsumeReport {
  const all = fightsOf(night.logs);
  const records = new Map<FoundLog, Records>(night.logs.map((log) => [log, recordsOf(log)]));
  const raiders = new Map<string, Omit<CheckedRaider, 'counts'>>();
  for (const { log, fight } of all) {
    if (!fight.kill && !wipes) continue;
    for (const person of fight.raiders) {
      const who = log.raiders[person.who];
      if (!who) continue;
      const { name, className } = who;
      const spec = specOf(
        className,
        person.spec,
        log.file === true,
        night.picked[name],
        night.planned[name],
      );
      const raider = raiders.get(name) ?? { name, className, spec, fights: [] };
      raider.spec = spec ?? raider.spec;
      raider.fights.push({
        boss: fight.boss,
        kill: fight.kill,
        report: log.title,
        spec,
        ...checkRaider(person, className, spec, fight, records.get(log) as Records),
      });
      raiders.set(name, raider);
    }
  }
  const checked = [...raiders.values()]
    .map((r) => ({ ...r, counts: countsOf(r.fights) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    bosses: all.filter((x) => x.fight.kill).length,
    wipes: all.filter((x) => !x.fight.kill).length,
    raiders: checked,
    required: gapsOf(checked, 'required'),
    easy: gapsOf(checked, 'easy'),
    mana: manaOf(night.logs),
  };
}
