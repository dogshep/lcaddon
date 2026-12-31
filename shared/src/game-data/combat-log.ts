import type { ClassName } from '../types.ts';

/** What the game's own combat log file says with a number, found in real files on 2026-12-31. */
export const CLASS_OF_NUMBER: Record<number, ClassName> = {
  1482: 'Mage',
  1484: 'Druid',
  1485: 'Hunter',
  1486: 'Paladin',
  1487: 'Priest',
  1488: 'Rogue',
  1489: 'Shaman',
  1490: 'Warlock',
  1491: 'Warrior',
};

/** Every food gives this buff beside its own, "Well Fed XP Boost". Its own never has a name in a file. */
export const ANY_FOOD = 1243969;

/**
 * A file doesn't say anyone's spec, but these spells give it away. Specs that share a list of
 * consumes don't have to be told apart.
 */
export const SPELLS_OF_SPEC: Record<ClassName, Record<string, string[]>> = {
  Druid: {
    Balance: ['Starfire', 'Starsurge'],
    Feral: ['Shred', 'Rip', 'Ferocious Bite'],
    Guardian: ['Maul', 'Lacerate'],
    Restoration: ['Rejuvenation', 'Regrowth', 'Swiftmend', 'Wild Growth', 'Healing Touch'],
  },
  Hunter: {
    'Beast Mastery': ['Bestial Wrath'],
    Marksmanship: ['Aimed Shot', 'Sniper Shot'],
    Survival: ['Mongoose Bite', 'Raptor Strike', 'Wyvern Sting'],
  },
  Mage: {
    Arcane: ['Arcane Blast', 'Arcane Missiles'],
    Fire: ['Fireball', 'Scorch', 'Pyroblast'],
    Frost: ['Frostbolt', 'Ice Lance'],
  },
  Paladin: {
    Holy: ['Flash of Light', 'Holy Light', 'Holy Shock'],
    Protection: ['Holy Shield', 'Seal of Fury'],
    Retribution: ['Seal of Command'],
  },
  Priest: {
    Discipline: ['Penance'],
    Holy: ['Renew', 'Heal', 'Flash Heal', 'Greater Heal', 'Prayer of Mending', 'Prayer of Healing'],
    Shadow: ['Mind Flay', 'Vampiric Embrace'],
    Smite: ['Smite', 'Holy Fire'],
  },
  Rogue: {
    Assassination: ['Mutilate', 'Envenom'],
    Combat: ['Sinister Strike', 'Blade Flurry'],
    Subtlety: ['Hemorrhage', 'Premeditation'],
  },
  Shaman: {
    Elemental: ['Chain Lightning'],
    Enhancement: ['Stormstrike'],
    Restoration: ['Chain Heal', 'Healing Wave', 'Lesser Healing Wave'],
  },
  Warlock: {
    Affliction: ['Wrack', 'Siphon Life'],
    Demonology: ['Metamorphosis', 'Demonic Empowerment'],
    Destruction: ['Conflagrate', 'Immolate', 'Incinerate'],
  },
  Warrior: {
    Arms: ['Mortal Strike'],
    Fury: ['Bloodthirst'],
    Protection: ['Shield Slam', 'Revenge'],
  },
};
