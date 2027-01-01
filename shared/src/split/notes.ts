import { BUFFS, type Buff } from '../game-data/buffs.ts';
import { RAID_TYPES } from '../game-data/raids.ts';
import type { Person, Raid, Role, Signup } from '../types.ts';

export interface RaidNotes {
  counts: Record<Role, number>;
  unknownRole: number;
  open: number;
  tanksShort: number;
  healersShort: number;
  tanksOver: number;
  healersOver: number;
  missingBuffs: Buff[];
}

/** The most people a raid takes who can only heal, or infinity where spare healers are fine. */
export const healerSpots = (raid: Raid) =>
  RAID_TYPES.find((t) => t.id === raid.typeId)?.noSpareHealers
    ? (raid.targets.healers.max ?? Number.POSITIVE_INFINITY)
    : Number.POSITIVE_INFINITY;

/** Spots a split leaves empty for a tank or healer, rather than give them to someone else. */
export const heldSpots = (raid: Raid, role: 'tank' | 'healer') =>
  Math.min(2, raid.targets[role === 'tank' ? 'tanks' : 'healers'].min);

/** 10-player raids would rather not have two tanks or two healers of one class. */
export const mixesClasses = (raid: Raid) => raid.size <= 10;

export const onlyHeals = (person: Signup) => person.role === 'healer' && !person.damageToo;

export const isImportant = (item: string, patterns: string[]) =>
  patterns.some((p) => p.trim() !== '' && item.toLowerCase().includes(p.trim().toLowerCase()));

export const bringsBuff = (person: Pick<Signup, 'className' | 'spec'>, buff: Buff) =>
  person.className !== null &&
  buff.classes.includes(person.className) &&
  (!buff.specs || (person.spec !== null && buff.specs.includes(person.spec)));

/** How many of the buffs these raids want are not there, when each raid needs its own. */
export const buffsShort = (raids: Raid[], people: Signup[]) =>
  BUFFS.reduce((short, buff) => {
    const wanted = raids.filter((r) => r.targets.buffs.includes(buff.id)).length;
    return short + Math.max(0, wanted - people.filter((p) => bringsBuff(p, buff)).length);
  }, 0);

export function raidNotes(raid: Raid, members: Person[]): RaidNotes {
  const counts: Record<Role, number> = { tank: 0, healer: 0, melee: 0, ranged: 0 };
  let unknownRole = 0;
  for (const m of members) {
    if (m.role) counts[m.role] += 1;
    else unknownRole += 1;
  }
  const { tanks, healers, buffs } = raid.targets;
  return {
    counts,
    unknownRole,
    open: raid.size - members.length,
    tanksShort: Math.max(0, tanks.min - counts.tank),
    healersShort: Math.max(0, healers.min - counts.healer),
    tanksOver: Math.max(0, counts.tank - (tanks.max ?? raid.size)),
    healersOver: Math.max(0, counts.healer - (healers.max ?? raid.size)),
    missingBuffs: BUFFS.filter(
      (b) => buffs.includes(b.id) && !members.some((m) => bringsBuff(m, b)),
    ),
  };
}

/** What pugs an open raid should look for, most needed first. */
export function pugNeeds(notes: RaidNotes): string[] {
  const needs: string[] = [];
  const say = (n: number, word: string) => {
    if (n > 0) needs.push(`${n} ${word}${n === 1 ? '' : 's'}`);
  };
  const tanks = Math.min(notes.open, notes.tanksShort);
  const healers = Math.min(notes.open - tanks, notes.healersShort);
  say(tanks, 'tank');
  say(healers, 'healer');
  const rest = notes.open - tanks - healers;
  if (rest > 0) needs.push(`${rest} damage`);
  return needs;
}
