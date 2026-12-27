import type { ClassName, Role } from '../types.ts';

/** What a job can ask for. Someone fits with one of the classes or the role. */
export interface Ability {
  id: string;
  name: string;
  classes?: ClassName[];
  role?: Role;
  /** Healers are busy, so they come after others for this. */
  healersLast?: boolean;
}

/**
 * Partly from a fan guide and partly from Classic, so it needs an officer's review. The sources are
 * in specs/005-boss-assignments/research.md.
 */
export const ABILITIES: Ability[] = [
  { id: 'tank', name: 'Tank', role: 'tank' },
  { id: 'heal', name: 'Heal', role: 'healer' },
  {
    id: 'interrupt',
    name: 'Interrupt',
    classes: ['Rogue', 'Shaman', 'Warrior', 'Mage'],
    healersLast: true,
  },
  { id: 'magic', name: 'Remove magic', classes: ['Priest', 'Paladin'] },
  { id: 'curse', name: 'Remove curses', classes: ['Mage', 'Druid'] },
  { id: 'poison', name: 'Cure poison', classes: ['Paladin', 'Shaman', 'Druid'] },
  { id: 'disease', name: 'Cure disease', classes: ['Priest', 'Paladin', 'Shaman'] },
  { id: 'sheep', name: 'Sheep', classes: ['Mage'] },
  {
    id: 'hibernate',
    name: 'Hibernate beasts and dragonkin',
    classes: ['Druid'],
    healersLast: true,
  },
  { id: 'banish', name: 'Banish demons and elementals', classes: ['Warlock'] },
  { id: 'shackle', name: 'Shackle undead', classes: ['Priest'] },
  { id: 'trap', name: 'Trap', classes: ['Hunter'] },
  { id: 'sap', name: 'Sap', classes: ['Rogue'] },
  { id: 'fear', name: 'Protect from fear', classes: ['Priest', 'Shaman'] },
  { id: 'tranquilize', name: 'Tranquilizing Shot', classes: ['Hunter'] },
  { id: 'kite', name: 'Kite or slow', classes: ['Hunter', 'Mage'] },
  { id: 'battle-res', name: 'Resurrect in combat', classes: ['Druid'] },
];

/** The game's own marks, which officers put over a target's head. */
export const MARKS = [
  'Star',
  'Circle',
  'Diamond',
  'Triangle',
  'Moon',
  'Square',
  'Cross',
  'Skull',
] as const;
