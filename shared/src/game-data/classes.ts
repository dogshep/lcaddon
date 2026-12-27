import type { ClassName, Role } from '../types.ts';

export interface SpecInfo {
  className: ClassName;
  spec: string;
  role: Role;
}

const spec = (className: ClassName, name: string, role: Role): SpecInfo => ({
  className,
  spec: name,
  role,
});

/**
 * Raid-Helper's WoW Forever template groups people by role, so the class comes from the spec.
 * A "1" on the end tells apart two classes that share a spec name.
 */
export const RAID_HELPER_SPECS: Record<string, SpecInfo> = {
  Protection: spec('Warrior', 'Protection', 'tank'),
  Protection1: spec('Paladin', 'Protection', 'tank'),
  Guardian: spec('Druid', 'Guardian', 'tank'),
  Arms: spec('Warrior', 'Arms', 'melee'),
  Fury: spec('Warrior', 'Fury', 'melee'),
  Retribution: spec('Paladin', 'Retribution', 'melee'),
  Feral: spec('Druid', 'Feral', 'melee'),
  Assassination: spec('Rogue', 'Assassination', 'melee'),
  Combat: spec('Rogue', 'Combat', 'melee'),
  Subtlety: spec('Rogue', 'Subtlety', 'melee'),
  Survival: spec('Hunter', 'Survival', 'melee'),
  Enhancement: spec('Shaman', 'Enhancement', 'melee'),
  Arcane: spec('Mage', 'Arcane', 'ranged'),
  Fire: spec('Mage', 'Fire', 'ranged'),
  Frost: spec('Mage', 'Frost', 'ranged'),
  Affliction: spec('Warlock', 'Affliction', 'ranged'),
  Demonology: spec('Warlock', 'Demonology', 'ranged'),
  Destruction: spec('Warlock', 'Destruction', 'ranged'),
  Beastmastery: spec('Hunter', 'Beast Mastery', 'ranged'),
  Marksmanship: spec('Hunter', 'Marksmanship', 'ranged'),
  Balance: spec('Druid', 'Balance', 'ranged'),
  Shadow: spec('Priest', 'Shadow', 'ranged'),
  Smite: spec('Priest', 'Smite', 'ranged'),
  Elemental: spec('Shaman', 'Elemental', 'ranged'),
  Discipline: spec('Priest', 'Discipline', 'healer'),
  Holy: spec('Priest', 'Holy', 'healer'),
  Holy1: spec('Paladin', 'Holy', 'healer'),
  Restoration: spec('Druid', 'Restoration', 'healer'),
  Restoration1: spec('Shaman', 'Restoration', 'healer'),
};

export const ALL_SPECS: SpecInfo[] = Object.values(RAID_HELPER_SPECS).sort(
  (a, b) => a.className.localeCompare(b.className) || a.spec.localeCompare(b.spec),
);

/** The game's own class colors. Priests are slightly gray, so they differ from plain text. */
export const CLASS_COLORS: Record<ClassName, string> = {
  Druid: '#ff7c0a',
  Hunter: '#aad372',
  Mage: '#3fc7eb',
  Paladin: '#f48cba',
  Priest: '#e8e8e8',
  Rogue: '#fff468',
  Shaman: '#3d8df5',
  Warlock: '#9d9ef5',
  Warrior: '#c69b6d',
};

export const CLASS_NAMES = [...new Set(ALL_SPECS.map((s) => s.className))];
