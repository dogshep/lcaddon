import type { ClassName } from '../types.ts';

export interface Buff {
  id: string;
  name: string;
  classes: ClassName[];
  /** When set, only these specs bring it. */
  specs?: string[];
}

/**
 * Raid-wide buffs and boss debuffs. The list comes from a fan guide and needs an officer's review:
 * https://warcraftmaps.com/guides/raid-buffs
 */
export const BUFFS: Buff[] = [
  { id: 'battle-shout', name: 'Battle Shout', classes: ['Warrior'] },
  { id: 'armor', name: 'Sunder or Expose Armor', classes: ['Warrior', 'Rogue'] },
  { id: 'gift', name: 'Gift of the Wild', classes: ['Druid'] },
  { id: 'faerie-fire', name: 'Faerie Fire', classes: ['Druid'] },
  { id: 'intellect', name: 'Arcane Brilliance', classes: ['Mage'] },
  { id: 'fortitude', name: 'Prayer of Fortitude', classes: ['Priest'] },
  { id: 'blessings', name: 'Greater Blessings', classes: ['Paladin'] },
  { id: 'totems', name: 'Shaman totems', classes: ['Shaman'] },
  { id: 'curses', name: 'Warlock curses', classes: ['Warlock'] },
  { id: 'hunters-mark', name: "Hunter's Mark", classes: ['Hunter'] },
  { id: 'trueshot', name: 'Trueshot Aura', classes: ['Hunter'], specs: ['Marksmanship'] },
  {
    id: 'crit-aura',
    name: 'Leader of the Pack or Moonkin Form',
    classes: ['Druid'],
    specs: ['Feral', 'Guardian', 'Balance'],
  },
];

export const DEFAULT_BUFFS = BUFFS.map((b) => b.id);
