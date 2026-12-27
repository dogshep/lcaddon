import { BUFFS, type Buff } from '../game-data/buffs.ts';
import type { Person, Raid, Role } from '../types.ts';

export interface ContestedItem {
  itemId: number;
  item: string;
  important: boolean;
  people: string[];
}

export interface RaidNotes {
  counts: Record<Role, number>;
  unknownRole: number;
  open: number;
  tanksShort: number;
  healersShort: number;
  tanksOver: number;
  healersOver: number;
  missingBuffs: Buff[];
  contested: ContestedItem[];
}

export const isImportant = (item: string, patterns: string[]) =>
  patterns.some((p) => p.trim() !== '' && item.toLowerCase().includes(p.trim().toLowerCase()));

export const bringsBuff = (person: Person, buff: Buff) =>
  person.className !== null &&
  buff.classes.includes(person.className) &&
  (!buff.specs || (person.spec !== null && buff.specs.includes(person.spec)));

export function raidNotes(raid: Raid, members: Person[], importantItems: string[]): RaidNotes {
  const counts: Record<Role, number> = { tank: 0, healer: 0, melee: 0, ranged: 0 };
  let unknownRole = 0;
  for (const m of members) {
    if (m.role) counts[m.role] += 1;
    else unknownRole += 1;
  }
  const { tanks, healers, buffs } = raid.targets;
  const wanted = new Map<number, ContestedItem>();
  for (const m of members) {
    for (const itemId of new Set(m.reserves.map((r) => r.itemId))) {
      const item = m.reserves.find((r) => r.itemId === itemId)?.item ?? '';
      const entry = wanted.get(itemId) ?? {
        itemId,
        item,
        important: isImportant(item, importantItems),
        people: [],
      };
      entry.people.push(m.id);
      wanted.set(itemId, entry);
    }
  }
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
    contested: [...wanted.values()]
      .filter((c) => c.people.length > 1)
      .sort(
        (a, b) =>
          Number(b.important) - Number(a.important) ||
          b.people.length - a.people.length ||
          a.item.localeCompare(b.item),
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
