import type { Buff } from './game-data/buffs.ts';
import { ALL_SPECS, type SpecInfo } from './game-data/classes.ts';
import { healerSpots, raidNotes } from './split/notes.ts';
import {
  type ClassName,
  type Person,
  playerOf,
  type Raid,
  type Role,
  type Rosters,
  type SaveEntry,
  type Signup,
} from './types.ts';
import { saveState } from './week.ts';

export type BackupRole = 'tank' | 'healer' | 'damage';

/** The specs people can also play in another role, by person. */
export type Backups = Record<string, { className: ClassName; spec: string }[]>;

/** What someone signed up as, before an officer changed it. */
export type SignedUpAs = Pick<Signup, 'className' | 'spec' | 'role'>;

const isDamage = (role: Role) => role === 'melee' || role === 'ranged';

/** Every spec that can be saved as a backup. Damage only counts for classes that can heal. */
export function backupSpecs(className: string | null): SpecInfo[] {
  const own = ALL_SPECS.filter((s) => s.className === className);
  return own.some((s) => s.role === 'healer') ? own : own.filter((s) => !isDamage(s.role));
}

/**
 * What officers can tick for a person: a spec in the role they signed up for adds nothing, and
 * only a healer can be asked to play damage instead.
 */
export const backupChoices = (signup: SignedUpAs): SpecInfo[] =>
  backupSpecs(signup.className).filter(
    (s) => s.role !== signup.role && (!isDamage(s.role) || signup.role === 'healer'),
  );

/** The damage specs a healer can also play. */
const damageSpecs = (person: Signup, backups: Backups): SpecInfo[] =>
  backupChoices(person).filter(
    (s) =>
      isDamage(s.role) &&
      backups[person.id]?.some((b) => b.className === s.className && b.spec === s.spec),
  );

/** Marks the healers who can also play damage, for a split. */
export const withDamageToo = <T extends Signup>(people: T[], backups: Backups): T[] =>
  people.map((p) => (damageSpecs(p, backups).length > 0 ? { ...p, damageToo: true } : p));

export interface BackupSwitch {
  person: Person;
  to: SpecInfo;
  /** The raid they are in at that time, or null when they are in none. */
  from: Raid | null;
  /** Needed buffs that nobody else in the raid they are in would bring. */
  loses: Buff[];
}

/**
 * A role a raid is short of, and who could fill it. `damage` is for a raid with spare healers, and
 * `short` then says how many.
 */
export interface Shortage {
  role: BackupRole;
  short: number;
  /** Names of people in that role who are on the roster but not coming. */
  away: string[];
  /** People elsewhere who already play the role and could be moved here. */
  ready: Pick<BackupSwitch, 'person' | 'from'>[];
  switches: BackupSwitch[];
}

interface Input {
  raids: Raid[];
  /** Everyone on this night. */
  people: Person[];
  /** People who are not coming, also when they are still on a roster. */
  away: Set<string>;
  /** The rosters on screen, saved or not. */
  rosters: Rosters;
  saves: SaveEntry[];
  backups: Backups;
}

const ROLES = ['tank', 'healer'] as const;

/** Finds who could fill the missing tanks and healers of each raid. It never changes anyone. */
export function whoCouldSwitch(input: Input): Record<string, Shortage[]> {
  const { raids, away, rosters, saves, backups } = input;
  const comes = (person: Person) => !away.has(person.id);
  const everyone = new Map(input.people.map((p) => [p.id, p]));
  const inRaid = new Map(
    raids.map((raid) => [
      raid.id,
      (rosters.slots[raid.id] ?? []).flatMap((slot) => {
        const person = slot && everyone.get(slot.id);
        return person ? [{ person, pinned: slot.pinned }] : [];
      }),
    ]),
  );
  const coming = (raid: Raid) => (inRaid.get(raid.id) ?? []).map((x) => x.person).filter(comes);
  const notesOf = (raid: Raid, members: Person[]) => raidNotes(raid, members);
  const shortOf = (raid: Raid, members: Person[], role: Role | null) => {
    const notes = notesOf(raid, members);
    return role === 'tank' ? notes.tanksShort : role === 'healer' ? notes.healersShort : 0;
  };

  /** The raid someone is in at this time, null for none, or undefined if they can't join. */
  const whereabouts = (person: Person, raid: Raid): Raid | null | undefined => {
    if (saveState(saves, person, raid) === 'elsewhere') return undefined;
    let from: Raid | null = null;
    for (const other of raids) {
      const slot = inRaid.get(other.id)?.find((x) => playerOf(x.person) === playerOf(person));
      if (!slot) continue;
      const same = slot.person.id === person.id;
      if (other.startTime === raid.startTime) {
        // Their other character plays then, or an officer chose that raid for them.
        if (!same || (slot.pinned && other.id !== raid.id)) return undefined;
        from = other;
      } else if (same && other.typeId === raid.typeId && other.name !== raid.name) {
        // A character can enter a raid once a week.
        return undefined;
      }
    }
    return from === null && rosters.benched.includes(person.id) ? undefined : from;
  };

  const shortages = (raid: Raid): Shortage[] => {
    const members = coming(raid);
    if (members.length === 0) return [];
    const spare = members.filter((p) => p.role === 'healer').length - healerSpots(raid);
    const couldDamage = members.flatMap((person) => {
      const others = members.filter((p) => p.id !== person.id);
      const had = notesOf(raid, members).missingBuffs;
      return damageSpecs(person, backups).map((to): BackupSwitch => {
        const after = notesOf(raid, [...others, { ...person, ...to }]).missingBuffs;
        return { person, to, from: raid, loses: after.filter((b) => !had.includes(b)) };
      });
    });
    const spareHealers: Shortage[] =
      spare > 0
        ? [{ role: 'damage', short: spare, away: [], ready: [], switches: couldDamage }]
        : [];
    const short = ROLES.flatMap((role) => {
      const short = shortOf(raid, members, role);
      if (short === 0) return [];
      const ready: Shortage['ready'] = [];
      const switches: BackupSwitch[] = [];
      for (const person of input.people) {
        if (!comes(person)) continue;
        const from = whereabouts(person, raid);
        if (from === undefined || (person.role === role && from?.id === raid.id)) continue;
        const own = from ? coming(from) : [];
        const others = own.filter((p) => p.id !== person.id);
        if (from && shortOf(from, others, person.role) > shortOf(from, own, person.role)) continue;
        if (person.role === role) {
          ready.push({ person, from });
          continue;
        }
        for (const to of backupSpecs(person.className)) {
          const can = backups[person.id]?.some(
            (b) => b.className === to.className && b.spec === to.spec,
          );
          if (to.role !== role || !can) continue;
          const after = from?.id === raid.id ? [...others, { ...person, ...to }] : others;
          const had = from ? notesOf(from, own).missingBuffs : [];
          const loses = from
            ? notesOf(from, after).missingBuffs.filter((b) => !had.includes(b))
            : [];
          switches.push({ person, to, from, loses });
        }
      }
      const place = (x: BackupSwitch) => (x.from?.id === raid.id ? 0 : x.from ? 2 : 1);
      switches.sort(
        (a, b) =>
          place(a) - place(b) ||
          Number(a.loses.length > 0) - Number(b.loses.length > 0) ||
          Number(a.person.status === 'tentative') - Number(b.person.status === 'tentative') ||
          a.person.order - b.person.order ||
          a.person.id.localeCompare(b.person.id),
      );
      const missing = (inRaid.get(raid.id) ?? [])
        .map((x) => x.person)
        .filter((p) => p.role === role && !comes(p))
        .map((p) => p.name);
      return [{ role, short, away: missing, ready, switches }];
    });
    return [...short, ...spareHealers];
  };
  return Object.fromEntries(raids.map((raid) => [raid.id, shortages(raid)]));
}
