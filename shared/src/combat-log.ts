import {
  type BuffChange,
  type FoundFight,
  type FoundLog,
  type FoundRaider,
  heldAt,
} from './consumes.ts';
import { ANY_FOOD, CLASS_OF_NUMBER, SPELLS_OF_SPEC } from './game-data/combat-log.ts';
import { CONSUME_OF_SPELL, LEFT_OUT, MANA_KIND_OF, WELL_FED } from './game-data/consumes.ts';
import { RAID_TYPES } from './game-data/raids.ts';

/** One raid in a file. */
export interface FileRaid {
  log: FoundLog;
  /** When its first boss was pulled. */
  start: string;
}

interface Person {
  id: string;
  className: string;
  listed: number[];
  weapon: number[];
  /** What changed or was used during the fight. */
  pull: Set<number>;
  later: Set<number>;
  specs: Map<string, number>;
}
interface Fight {
  boss: string;
  at: number;
  end: number;
  instance: string;
  kill: boolean;
  people: Map<string, Person>;
}

interface ManaCast {
  who: string;
  spell: number;
  at: number;
  boss: boolean;
  instance: string;
}

/** Most lines are casts, so only those that look like one of these are read outside a boss. */
const MANA_CAST = new RegExp(`,(?:${[...MANA_KIND_OF.keys()].join('|')}),"`);

/** A longer break starts another raid. */
const BREAK_MS = 3_600_000;

/** Splits at commas, but not at those inside quotes. Stops early, because lines are long. */
function fieldsOf(line: string, count: number): string[] {
  const fields: string[] = [];
  let from = 0;
  while (fields.length < count && from <= line.length) {
    const quoted = line[from] === '"' ? line.indexOf('"', from + 1) + 1 : 0;
    const comma = line.indexOf(',', quoted || from);
    const end = comma === -1 ? line.length : comma;
    fields.push(quoted ? line.slice(from + 1, quoted - 1) : line.slice(from, end));
    from = end + 1;
  }
  return fields;
}

/** "12/29/2026 19:43:14.017-5" is in the time of that computer, 5 hours behind UTC. */
function timeOf(stamp: string): number | null {
  const found = stamp.match(/^(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+)\.(\d+)([+-][\d.]+)?$/);
  if (!found) return null;
  const [month, day, year, hour, minute, second] = found.slice(1, 7).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const ms = Number((found[7] ?? '').slice(0, 3).padEnd(3, '0'));
  if (found[8] === undefined) {
    return new Date(year, month - 1, day, hour, minute, second, ms).getTime();
  }
  const utc = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  return utc - Number(found[8]) * 3_600_000;
}

/** "Aldo-Tankard-Normal-US" is Aldo Tankard. */
const nameOf = (text: string) => text.replace(/-[^-]+-[A-Z]{2}$/, '').replaceAll('-', ' ');

/** What was applied at a pull is written as (who, buff, count), one after the other. */
const listedIn = (line: string) =>
  line
    .slice(line.lastIndexOf('[') + 1, line.lastIndexOf(']'))
    .split(',')
    .flatMap((x, i) => (i % 3 === 1 ? [Number(x)] : []));

function specIn(className: string, spells: Map<string, number>): string | null {
  const counts = Object.entries(SPELLS_OF_SPEC[className as keyof typeof SPELLS_OF_SPEC] ?? {})
    .map(([spec, names]) => ({
      spec,
      count: names.reduce((sum, name) => sum + (spells.get(name) ?? 0), 0),
    }))
    .sort((a, b) => b.count - a.count);
  return counts[0]?.count ? counts[0].spec : null;
}

/**
 * Reads the game's combat log file line by line and finds the same as a Warcraft Logs report. It
 * runs on the officer's computer, so the file never leaves it.
 */
export function combatLogReader() {
  const names = new Map<string, string>();
  const zones = new Map<string, string>();
  const changes = new Map<string, BuffChange[]>();
  const fights: Fight[] = [];
  const mana: ManaCast[] = [];
  let fight: Fight | null = null;
  let instance = '';

  const readBuff = (line: string, on: boolean, start: boolean, at: number) => {
    const f = fieldsOf(line, 10);
    const [who, spell] = [f[5] ?? '', Number(f[9])];
    if (!who.startsWith('Player-') || !CONSUME_OF_SPELL.has(spell)) return;
    names.set(who, f[6] ?? '');
    if (LEFT_OUT.has(spell)) {
      const list = changes.get(who);
      if (list) list.push({ spell, at, on });
      else changes.set(who, [{ spell, at, on }]);
    }
    const person = fight?.people.get(who);
    if (!person || person.pull.has(spell) || person.later.has(spell)) return;
    // A buff that ends or is renewed before it ever starts was there at the pull.
    if (start) person.later.add(spell);
    else person.pull.add(spell);
  };

  const readCast = (line: string) => {
    const f = fieldsOf(line, 11);
    const person = fight?.people.get(f[1] ?? '');
    if (!person) return;
    names.set(person.id, f[2] ?? '');
    const [spell, name] = [Number(f[9]), f[10] ?? ''];
    person.specs.set(name, (person.specs.get(name) ?? 0) + 1);
    if (CONSUME_OF_SPELL.has(spell) && !person.pull.has(spell)) person.later.add(spell);
  };

  const readMana = (line: string, stamp: string) => {
    const f = fieldsOf(line, 10);
    const [who, spell, at] = [f[1] ?? '', Number(f[9]), timeOf(stamp)];
    if (at === null || !who.startsWith('Player-') || !MANA_KIND_OF.has(spell)) return;
    names.set(who, f[2] ?? '');
    mana.push({ who, spell, at, boss: fight !== null, instance: fight?.instance ?? instance });
  };

  const readPerson = (line: string) => {
    const f = fieldsOf(line, 26);
    const id = f[1] ?? '';
    if (!fight || !id.startsWith('Player-')) return;
    fight.people.set(id, {
      id,
      className: CLASS_OF_NUMBER[Number(f[25])] ?? '',
      listed: listedIn(line),
      weapon: [
        ...new Set([...line.matchAll(/\(\d+,\d+,\(\d+,(\d+),\d+\)/g)].map((x) => Number(x[1]))),
      ].filter((x) => x > 0),
      pull: new Set(),
      later: new Set(),
      specs: new Map(),
    });
  };

  const add = (whole: string) => {
    const gap = whole.indexOf('  ');
    if (gap === -1) return;
    const line = whole.slice(gap + 2).trimEnd();
    const kind = line.slice(0, line.indexOf(','));
    if (kind === 'SPELL_CAST_SUCCESS') {
      if (fight) readCast(line);
      if (MANA_CAST.test(line)) readMana(line, whole.slice(0, gap));
      return;
    }
    if (kind === 'COMBATANT_INFO') {
      readPerson(line);
      return;
    }
    if (kind === 'ZONE_CHANGE') {
      const [, id = '', name = ''] = fieldsOf(line, 3);
      instance = id;
      // Parts of a raid have names of their own.
      if (!zones.has(id) || RAID_TYPES.some((t) => t.name === name)) zones.set(id, name);
      return;
    }
    if (kind === 'ENCOUNTER_END') {
      if (fight) {
        fight.kill = fieldsOf(line, 6)[5] === '1';
        fight.end = timeOf(whole.slice(0, gap)) ?? fight.at;
      }
      fight = null;
      return;
    }
    const buff = kind.startsWith('SPELL_AURA_') ? kind.slice(11) : '';
    const known = buff === 'APPLIED' || buff === 'REFRESH' || buff === 'REMOVED';
    if (!known && kind !== 'ENCOUNTER_START') return;
    const at = timeOf(whole.slice(0, gap));
    if (at === null) return;
    if (known) {
      readBuff(line, buff !== 'REMOVED', buff === 'APPLIED', at);
      return;
    }
    const f = fieldsOf(line, 6);
    fight = { boss: f[2] ?? '', at, end: at, instance: f[5] ?? '', kill: false, people: new Map() };
    fights.push(fight);
  };

  const raidOf = (own: Fight[], used: ManaCast[]): FileRaid => {
    const zone = zones.get(own[0]?.instance ?? '') ?? 'Raid';
    const night = new Map<string, Map<string, number>>();
    for (const person of own.flatMap((f) => [...f.people.values()])) {
      const all = night.get(person.id) ?? new Map<string, number>();
      for (const [name, n] of person.specs) all.set(name, (all.get(name) ?? 0) + n);
      night.set(person.id, all);
    }
    // Someone may only have been there for trash.
    const ids = [...new Set([...night.keys(), ...used.map((x) => x.who)])];
    const classes = new Map(
      own.flatMap((f) => [...f.people.values()].map((p) => [p.id, p.className])),
    );
    const found = (f: Fight, p: Person): FoundRaider => {
      const pull = new Set([
        ...p.listed.flatMap((x) =>
          x === ANY_FOOD ? [WELL_FED] : x !== WELL_FED && CONSUME_OF_SPELL.has(x) ? [x] : [],
        ),
        ...heldAt(changes.get(p.id) ?? [], f.at),
        ...p.pull,
      ]);
      return {
        who: ids.indexOf(p.id),
        spec: specIn(p.className, p.specs) ?? specIn(p.className, night.get(p.id) ?? new Map()),
        pull: [...pull],
        later: [...p.later].filter((x) => !pull.has(x)),
        listed: p.listed.length > 0,
        weapon: p.weapon,
      };
    };
    return {
      start: new Date(own[0]?.at ?? 0).toISOString(),
      log: {
        title: zone,
        file: true,
        raiders: ids.map((id) => ({
          name: nameOf(names.get(id) ?? 'Unknown'),
          className: classes.get(id) ?? '',
        })),
        fights: own.map(
          (f): FoundFight => ({
            boss: f.boss,
            at: f.at,
            kill: f.kill,
            typeId: RAID_TYPES.find((t) => t.name === zone)?.id ?? null,
            raiders: [...f.people.values()].map((p) => found(f, p)),
          }),
        ),
        mana: used.map(({ who, spell, at, boss }) => ({ who: ids.indexOf(who), spell, at, boss })),
      },
    };
  };

  /** Newest first. */
  const raids = (): FileRaid[] => {
    const groups: Fight[][] = [];
    // A pull without anyone in it can't tell anything.
    for (const f of fights.filter((x) => x.people.size > 0)) {
      const last = groups.at(-1)?.at(-1);
      if (last && last.instance === f.instance && f.at - last.at < BREAK_MS) groups.at(-1)?.push(f);
      else groups.push([f]);
    }
    const usedIn = new Map<Fight[], ManaCast[]>(groups.map((own) => [own, []]));
    for (const use of mana) {
      const away = (own: Fight[]) =>
        Math.max((own[0]?.at ?? 0) - use.at, use.at - (own.at(-1)?.end ?? 0), 0);
      // Trash has no raid of its own, so it goes with the nearest bosses in the same place.
      const [near] = groups
        .filter((own) => own[0]?.instance === use.instance && away(own) < BREAK_MS)
        .sort((a, b) => away(a) - away(b));
      if (near) usedIn.get(near)?.push(use);
    }
    return groups.map((own) => raidOf(own, usedIn.get(own) ?? [])).reverse();
  };

  return { add, raids };
}
