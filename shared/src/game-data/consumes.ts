import type { ClassName } from '../types.ts';

/** What Wowhead's WoW Forever guides recommend for each spec, read on 2026-12-29. */

export type ConsumeKind = 'flask' | 'food' | 'elixir' | 'weapon' | 'potion' | 'other';

/** What a log shows for each item: the buff or the cast, not the item. */
const SPELLS = {
  flask: {
    'Flask of Chromatic Resistance': 17629,
    'Flask of Distilled Wisdom': 17627,
    'Flask of Natural Accuracy': 1293740,
    'Flask of Natural Aggression': 1293741,
    'Flask of Natural Precision': 1293742,
    'Flask of Natural Swiftness': 1293743,
    'Flask of Supreme Power': 17628,
    'Flask of the Titans': 17626,
  },
  elixir: {
    'Arcane Elixir': 11390,
    'Distilled Firewater': 17038,
    'Elixir of Cunning': 1250918,
    'Elixir of Fire Power': 7844,
    'Elixir of Greater Agility': 11334,
    'Elixir of Greater Defense': 11348,
    'Elixir of Greater Fortitude': 1250931,
    'Elixir of Greater Intellect': 11396,
    'Elixir of Greater Spirit': 1250979,
    'Elixir of Greater Strength': 11405,
    'Elixir of Holy Power': 1310077,
    'Elixir of Minor Force': 1245249,
    'Elixir of Nature Power': 1250972,
    'Elixir of Sages': 1250941,
    'Elixir of Shadow Power': 11474,
    'Elixir of Wicked Regeneration': 1250932,
    'Elixir of the Grizzly': 1250986,
    'Elixir of the Mongoose': 17538,
    'Elixir of the Owl': 1250940,
    'Elixir of the Phalanx': 1250920,
    'Elixir of the Whale': 1250981,
    'Gift of Arthas': 11371,
    'Greater Arcane Elixir': 17539,
    "Greater Cleric's Elixir": 1250926,
    'Greater Mageblood Elixir': 1250948,
    'Juju Might': 16329,
    'Juju Power': 16323,
    'Mageblood Elixir': 24363,
    "Troll's Blood Elixir": 3223,
    'Winterfall Firewater': 17038,
  },
  weapon: {
    'Brilliant Wizard Oil': 25122,
    'Dense Sharpening Stone': 16138,
    'Dense Weightstone': 16622,
    'Elemental Sharpening Stone': 22756,
    'Frost Oil': 3595,
    'Lesser Mana Oil': 25120,
    'Lesser Wizard Oil': 25119,
    'Shadow Oil': 3594,
    'Wizard Oil': 25121,
  },
  potion: {
    'Caustic Smog Potion': 1252525,
    'Dragonfire Potion': 1252554,
    'Free Action Potion': 6615,
    'Great Rage Potion': 6613,
    'Greater Arcane Protection Potion': 17549,
    'Greater Fire Protection Potion': 17543,
    'Greater Frost Protection Potion': 17544,
    'Greater Nature Protection Potion': 17546,
    'Greater Shadow Protection Potion': 17548,
    'Greater Stoneshield Potion': 17540,
    'Limited Invulnerability Potion': 3169,
    'Major Frenzy Potion': 1251940,
    'Major Healing Potion': 17534,
    'Major Mana Potion': 17531,
    "Major Mender's Potion": 1251948,
    'Major Rejuvenation Potion': 22729,
    'Major Spellblasting Potion': 1251932,
    'Mighty Rage Potion': 17528,
    'Potion of Beast Slaying': 1252559,
    'Potion of Demon Slaying': 11406,
    'Potion of Elemental Purging': 1252558,
    'Potion of Venomous Blood': 1251986,
    'Restored Mana Potion': 1312702,
  },
  other: {
    'Blessed Sunfruit': 18124,
    'Bogling Root': 5665,
    'Cerebral Cortex Compound': 10692,
    'Dark Iron Bomb': 19784,
    'Dark Rune': 27869,
    'Demonic Rune': 16666,
    'Dense Dynamite': 23063,
    'Dragonbreath Chili': 15852,
    'Ez-Thro Dynamite II': 23000,
    'Gizzard Gum': 10693,
    'Goblin Sapper Charge': 13241,
    'Gordok Green Grog': 22789,
    'Ground Scorpok Assay': 10669,
    "Kreeg's Stout Beatdown": 22790,
    'Lung Juice Cocktail': 10668,
    'Major Firestone': 17949,
    'Major Healthstone': 11732,
    'Major Spellstone': 1237159,
    'Mana Citrine': 10057,
    'Mana Ruby': 10058,
    'R.O.I.D.S.': 10667,
    'Rumsey Rum Black Label': 25804,
    'Rumsey Rum Dark': 25722,
    'SAF-T Clever Dynamite': 1269282,
    'Scroll of Imbue Greater Flame': 1302311,
    'Scroll of Imbue Greater Frost': 1302312,
    'Scroll of Imbue Precision': 1302310,
    'Thistle Tea': 9512,
    'Thorium Grenade': 19769,
    'Warmed Rumsey Rum with Cream': 460332,
    'Whipper Root Tuber': 15700,
  },
} as const;

type Spells = typeof SPELLS;
export type Consume = { [K in keyof Spells]: keyof Spells[K] }[keyof Spells];

/** Stands for any food buff. They all have this name, and each food has its own number. */
export const WELL_FED = 0;
export const WELL_FED_NAME = 'Well Fed';

interface KnownConsume {
  name: string;
  kind: ConsumeKind;
}

/** By spell. Two items can cast the same one. */
export const CONSUME_OF_SPELL = new Map<number, KnownConsume>([
  [WELL_FED, { name: 'Food', kind: 'food' }],
]);
for (const [kind, items] of Object.entries(SPELLS)) {
  for (const [name, spell] of Object.entries(items) as [string, number][]) {
    const same = CONSUME_OF_SPELL.get(spell);
    CONSUME_OF_SPELL.set(spell, {
      name: same ? `${same.name} or ${name}` : name,
      kind: kind as ConsumeKind,
    });
  }
}

const SPELL_OF = new Map<string, number>(Object.values(SPELLS).flatMap((x) => Object.entries(x)));
export const spellOf = (name: Consume): number => SPELL_OF.get(name) ?? -1;

/** The evening of 2026-12-17, when the game started to list more consumes. */
const LISTED_MORE = Date.UTC(2026, 11, 18, 1, 38);

/**
 * At a pull the game lists everyone's buffs, but it leaves these out while they are active, so not
 * being in the list proves nothing. Found by comparing real logs with who drank what. `until` is
 * when the game began to list one, and `minutes` how long it lasts.
 */
export const LEFT_OUT = new Map<number, { minutes: number; until: number }>(
  (
    [
      ['Greater Mageblood Elixir', 60, Infinity],
      ["Greater Cleric's Elixir", 60, Infinity],
      ['Elixir of Minor Force', 60, Infinity],
      ['Elixir of Holy Power', 60, Infinity],
      ['Elixir of the Whale', 60, Infinity],
      ['Arcane Elixir', 60, Infinity],
      ['Flask of Natural Swiftness', 120, Infinity],
      ['Rumsey Rum Dark', 15, Infinity],
      ['Flask of Natural Accuracy', 120, LISTED_MORE],
      ['Flask of Natural Aggression', 120, LISTED_MORE],
      ['Flask of Natural Precision', 120, LISTED_MORE],
      ['Elixir of Fire Power', 60, LISTED_MORE],
      ['Elixir of Greater Fortitude', 60, LISTED_MORE],
      ['Elixir of Nature Power', 60, LISTED_MORE],
      ['Elixir of the Phalanx', 60, LISTED_MORE],
      ['Gift of Arthas', 60, LISTED_MORE],
      ["Troll's Blood Elixir", 60, LISTED_MORE],
    ] satisfies [Consume, number, number][]
  ).map(([name, minutes, until]) => [spellOf(name), { minutes, until }]),
);

/** What is added up over a whole raid, by the spell of each one. Weaker mana potions count too. */
export const MANA_SPELLS = {
  'Mana potions': [17531, 1312702, 17530, 11903, 2023, 438, 437],
  'Dark Runes': [27869],
  'Demonic Runes': [16666],
};
export type ManaKind = keyof typeof MANA_SPELLS;
export const MANA_KINDS = Object.keys(MANA_SPELLS) as ManaKind[];
export const MANA_KIND_OF = new Map(
  MANA_KINDS.flatMap((kind) => MANA_SPELLS[kind].map((spell) => [spell, kind] as const)),
);

/**
 * Logs give a weapon oil or stone as the number of its temporary enchant. Any other number, such as
 * a poison or a shaman's weapon spell, still shows that something is on the weapon.
 */
export const WEAPON_ENCHANTS: Record<number, Consume> = {
  25: 'Shadow Oil',
  26: 'Frost Oil',
  1643: 'Dense Sharpening Stone',
  1703: 'Dense Weightstone',
  2506: 'Elemental Sharpening Stone',
  2625: 'Lesser Mana Oil',
  2626: 'Lesser Wizard Oil',
  2627: 'Wizard Oil',
  2628: 'Brilliant Wizard Oil',
};

/** Any one of them counts. */
export interface ConsumeGroup {
  name: string;
  any: Consume[];
}

const group = (name: string, ...any: Consume[]): ConsumeGroup => ({ name, any });
/** An item that is a group of its own. */
const only = (name: Consume): ConsumeGroup => group(name, name);

const AGILITY = group(
  'Agility elixir',
  'Elixir of the Mongoose',
  'Elixir of Greater Agility',
  'Elixir of Cunning',
);
const STRENGTH = group(
  'Strength elixir',
  'Juju Power',
  'Elixir of Greater Strength',
  'Elixir of the Grizzly',
);
const ATTACK_POWER = group(
  'Attack power elixir',
  'Juju Might',
  'Winterfall Firewater',
  'Distilled Firewater',
);
const SPELL_POWER = group('Spell power elixir', 'Greater Arcane Elixir', 'Arcane Elixir');
/** These don't stack with each other, so the cheapest will do. */
const CRIT = group(
  '2% crit elixir',
  'Elixir of the Owl',
  'Elixir of Sages',
  'Elixir of the Whale',
  'Elixir of the Grizzly',
  'Elixir of the Mongoose',
);
const HEALTH = group('Health elixir', 'Elixir of the Phalanx', 'Elixir of Greater Fortitude');
const MANA = group('Mana regeneration elixir', 'Greater Mageblood Elixir', 'Mageblood Elixir');
const HEALING = only("Greater Cleric's Elixir");
const HOLY = only('Elixir of Holy Power');
const NATURE = only('Elixir of Nature Power');
const SHADOW = only('Elixir of Shadow Power');
const FIRE = only('Elixir of Fire Power');
const FORCE = only('Elixir of Minor Force');
const ARTHAS = only('Gift of Arthas');
const TROLL = only("Troll's Blood Elixir");
const CHILI = only('Dragonbreath Chili');
const TEA = only('Thistle Tea');

const RUNE = group('Rune', 'Dark Rune', 'Demonic Rune');
const BLASTED_LANDS = group(
  'Blasted Lands buff',
  'R.O.I.D.S.',
  'Ground Scorpok Assay',
  'Lung Juice Cocktail',
  'Cerebral Cortex Compound',
  'Gizzard Gum',
);
const ALCOHOL = group(
  'Alcohol',
  'Rumsey Rum Black Label',
  'Rumsey Rum Dark',
  'Warmed Rumsey Rum with Cream',
  'Gordok Green Grog',
  "Kreeg's Stout Beatdown",
);
const EXPLOSIVE = group(
  'Explosive',
  'Goblin Sapper Charge',
  'Dense Dynamite',
  'Thorium Grenade',
  'Dark Iron Bomb',
  'Ez-Thro Dynamite II',
  'SAF-T Clever Dynamite',
);
const STAFF_SCROLL = group(
  'Staff scroll',
  'Scroll of Imbue Greater Flame',
  'Scroll of Imbue Greater Frost',
  'Scroll of Imbue Precision',
);
const MANA_GEM = group('Mana gem', 'Mana Ruby', 'Mana Citrine');
const WARLOCK_STONE = group('Spellstone or Firestone', 'Major Spellstone', 'Major Firestone');

const STRENGTH_FOOD = ['Smoked Desert Dumplings', 'Bear Bruscitti', 'Steaming Stag Steak'];
const AGILITY_FOOD = ['Flank au Poivre', 'Swiftstrike Steak'];
const SPELL_FOOD = ['Lobster Stew', 'Baked Salmon'];
const STAMINA_FOOD = ['Clam Linguine', 'Savory Turtle Stew'];
const HEALER_FOOD = ["Sage's Tea", 'Wicked Smoothie'];
const ROGUE_FOOD = [...AGILITY_FOOD, 'Poached Sunscale Salmon', 'Mightfish Steak'];

/** Their bonus only works in these raids. */
export const NATURAL_FLASKS: Consume[] = [
  'Flask of Natural Aggression',
  'Flask of Natural Precision',
  'Flask of Natural Accuracy',
  'Flask of Natural Swiftness',
];
export const NATURAL_FLASK_RAIDS = ['hyjal-summit', 'barrow-deeps'];

const [AGGRESSION, PRECISION, ACCURACY, SWIFTNESS] = [
  'Flask of Natural Aggression',
  'Flask of Natural Precision',
  'Flask of Natural Accuracy',
  'Flask of Natural Swiftness',
] as const;
const TITANS = 'Flask of the Titans';
const SUPREME = 'Flask of Supreme Power';
const WISDOM = 'Flask of Distilled Wisdom';
const RESISTANCE = 'Flask of Chromatic Resistance';

const STONE: Consume[] = [
  'Elemental Sharpening Stone',
  'Dense Sharpening Stone',
  'Dense Weightstone',
];
const DENSE_STONE: Consume[] = ['Dense Weightstone', 'Dense Sharpening Stone'];
const CASTER_POTION: Consume[] = ['Major Spellblasting Potion', 'Major Mana Potion'];
const TANK_POTION: Consume[] = [
  'Greater Stoneshield Potion',
  'Mighty Rage Potion',
  'Great Rage Potion',
];

/** Which label each part gets is the guild's choice. Wowhead mostly doesn't rank them. */
export interface SpecConsumes {
  guide: string | null;
  /** The day the guide was last changed, or null if it didn't say. */
  updated: string | null;
  /** Required. Empty when the guide names none, and then any flask counts. */
  flask: Consume[];
  /** Required. Any food buff counts, and these are the best ones. */
  food: string[];
  /** Required. */
  elixirs: ConsumeGroup[];
  /** Easy wins, like the next two. */
  weapon: Consume[];
  second: ConsumeGroup[];
  potion: Consume[];
  optional: ConsumeGroup[];
}

const guide = (path: string, role: 'dps' | 'healer' | 'tank') =>
  `https://www.wowhead.com/forever/guide/classes/${path}/enchants-consumables-pve-${role}`;

const rogue = (spec: string, updated: string | null): SpecConsumes => ({
  guide: guide(`rogue/${spec}`, 'dps'),
  updated,
  flask: [AGGRESSION, PRECISION, ACCURACY, SWIFTNESS, TITANS],
  food: ROGUE_FOOD,
  elixirs: [AGILITY, STRENGTH, ATTACK_POWER],
  weapon: STONE,
  second: [HEALTH],
  potion: ['Major Frenzy Potion', 'Dragonfire Potion', 'Caustic Smog Potion'],
  optional: [CHILI, TEA, BLASTED_LANDS, EXPLOSIVE],
});

const rangedHunter = (spec: string): SpecConsumes => ({
  guide: guide(`hunter/${spec}`, 'dps'),
  updated: '2026-12-17',
  flask: [AGGRESSION, WISDOM],
  food: AGILITY_FOOD,
  elixirs: [AGILITY, ATTACK_POWER],
  weapon: ['Lesser Mana Oil'],
  second: [MANA, HEALTH],
  potion: ['Major Frenzy Potion', 'Major Mana Potion'],
  optional: [CHILI, RUNE, BLASTED_LANDS, EXPLOSIVE],
});

const mage = (spec: string, updated: string, optional: ConsumeGroup[]): SpecConsumes => ({
  guide: guide(`mage/${spec}`, 'dps'),
  updated,
  flask: [SUPREME],
  food: SPELL_FOOD,
  elixirs: [SPELL_POWER],
  weapon: ['Wizard Oil'],
  second: [CRIT, MANA],
  potion: [...CASTER_POTION, 'Potion of Elemental Purging'],
  optional: [HEALTH, STAFF_SCROLL, MANA_GEM, RUNE, EXPLOSIVE, ...optional],
});

const warlock = (spec: string, optional: ConsumeGroup[]): SpecConsumes => ({
  guide: guide(`warlock/${spec}`, 'dps'),
  updated: '2026-12-23',
  flask: [SUPREME],
  food: SPELL_FOOD,
  elixirs: [SPELL_POWER, SHADOW],
  weapon: ['Wizard Oil'],
  second: [CRIT],
  potion: CASTER_POTION,
  optional: [WARLOCK_STONE, HEALTH, MANA, RUNE, BLASTED_LANDS, ALCOHOL, EXPLOSIVE, ...optional],
});

const healingPriest = (spec: string, updated: string): SpecConsumes => ({
  guide: guide(`priest/${spec}`, 'healer'),
  updated,
  flask: [WISDOM, AGGRESSION],
  food: HEALER_FOOD,
  elixirs: [HEALING, MANA],
  weapon: ['Lesser Mana Oil', 'Lesser Wizard Oil'],
  second: [CRIT],
  potion: ['Major Mana Potion', "Major Mender's Potion"],
  optional: [RUNE, ALCOHOL],
});

export const CONSUME_LISTS: Record<ClassName, Record<string, SpecConsumes>> = {
  Warrior: {
    Fury: {
      guide: guide('warrior/fury', 'dps'),
      updated: '2026-12-25',
      flask: [AGGRESSION],
      food: STRENGTH_FOOD,
      elixirs: [AGILITY, STRENGTH, ATTACK_POWER],
      weapon: STONE,
      second: [HEALTH],
      potion: ['Mighty Rage Potion'],
      optional: [FORCE, CHILI, BLASTED_LANDS, EXPLOSIVE],
    },
    Arms: {
      guide: guide('warrior/arms', 'dps'),
      updated: '2026-12-13',
      flask: [TITANS],
      food: STRENGTH_FOOD,
      elixirs: [AGILITY, STRENGTH, ATTACK_POWER],
      weapon: [...STONE, 'Frost Oil', 'Shadow Oil'],
      second: [HEALTH],
      potion: ['Mighty Rage Potion', 'Great Rage Potion', 'Major Frenzy Potion'],
      optional: [FORCE, CHILI, TROLL, BLASTED_LANDS, ALCOHOL, EXPLOSIVE],
    },
    Protection: {
      guide: guide('warrior/protection', 'tank'),
      updated: '2026-12-18',
      flask: [TITANS, PRECISION, RESISTANCE],
      food: [...STAMINA_FOOD, ...STRENGTH_FOOD],
      elixirs: [HEALTH, AGILITY, STRENGTH],
      weapon: STONE,
      second: [ATTACK_POWER],
      potion: TANK_POTION,
      optional: [ARTHAS, FORCE, CHILI, TROLL, BLASTED_LANDS, ALCOHOL, EXPLOSIVE],
    },
  },
  Paladin: {
    Protection: {
      guide: guide('paladin/protection', 'tank'),
      updated: '2026-12-04',
      flask: [TITANS, SUPREME, PRECISION, RESISTANCE],
      food: [...STAMINA_FOOD, ...SPELL_FOOD],
      elixirs: [HEALTH, SPELL_POWER, HOLY],
      weapon: ['Frost Oil', 'Shadow Oil', 'Wizard Oil'],
      second: [MANA],
      potion: ['Greater Stoneshield Potion', 'Major Mana Potion', 'Major Spellblasting Potion'],
      optional: [
        STRENGTH,
        AGILITY,
        ATTACK_POWER,
        ARTHAS,
        FORCE,
        CHILI,
        RUNE,
        BLASTED_LANDS,
        ALCOHOL,
        EXPLOSIVE,
      ],
    },
    Retribution: {
      guide: guide('paladin/retribution', 'dps'),
      updated: '2026-12-13',
      flask: [SUPREME],
      food: SPELL_FOOD,
      elixirs: [SPELL_POWER, HOLY, AGILITY],
      weapon: ['Shadow Oil', 'Brilliant Wizard Oil'],
      second: [STRENGTH, ATTACK_POWER, HEALTH],
      potion: CASTER_POTION,
      optional: [CHILI, RUNE, BLASTED_LANDS, ALCOHOL],
    },
    Holy: {
      guide: guide('paladin/holy', 'healer'),
      updated: '2026-12-07',
      flask: [WISDOM],
      food: ["Sage's Tea"],
      elixirs: [HEALING, MANA],
      weapon: ['Lesser Mana Oil'],
      second: [CRIT],
      potion: ['Major Mana Potion'],
      optional: [RUNE],
    },
  },
  Druid: {
    Guardian: {
      guide: guide('druid/feral', 'tank'),
      updated: '2026-12-07',
      flask: [TITANS, PRECISION, RESISTANCE],
      food: [...STAMINA_FOOD, ...STRENGTH_FOOD],
      elixirs: [HEALTH, AGILITY, STRENGTH],
      weapon: DENSE_STONE,
      second: [ATTACK_POWER],
      potion: TANK_POTION,
      optional: [MANA, ARTHAS, FORCE, CHILI, RUNE, BLASTED_LANDS, ALCOHOL, EXPLOSIVE],
    },
    Feral: {
      guide: guide('druid/feral', 'dps'),
      updated: '2026-12-07',
      flask: [],
      food: [...AGILITY_FOOD, ...STRENGTH_FOOD],
      elixirs: [AGILITY, STRENGTH, ATTACK_POWER],
      weapon: [...DENSE_STONE, 'Frost Oil'],
      second: [HEALTH, MANA],
      potion: ['Mighty Rage Potion', 'Major Mana Potion', 'Major Frenzy Potion'],
      optional: [ARTHAS, CHILI, TEA, RUNE, BLASTED_LANDS, ALCOHOL, EXPLOSIVE],
    },
    Balance: {
      guide: guide('druid/balance', 'dps'),
      updated: '2026-12-08',
      flask: [SUPREME, ACCURACY],
      food: SPELL_FOOD,
      elixirs: [SPELL_POWER, NATURE],
      weapon: ['Wizard Oil', 'Lesser Wizard Oil'],
      second: [CRIT, MANA],
      potion: CASTER_POTION,
      optional: [RUNE],
    },
    Restoration: {
      guide: guide('druid/restoration', 'healer'),
      updated: '2026-12-15',
      flask: [WISDOM, AGGRESSION, SWIFTNESS],
      food: HEALER_FOOD,
      elixirs: [HEALING, MANA],
      weapon: ['Lesser Mana Oil'],
      second: [CRIT],
      potion: ['Major Mana Potion'],
      optional: [HEALTH, TROLL, RUNE, BLASTED_LANDS, ALCOHOL, EXPLOSIVE],
    },
  },
  Rogue: {
    Assassination: rogue('assassination', '2026-12-27'),
    Combat: rogue('combat', null),
    Subtlety: rogue('subtlety', '2026-12-27'),
  },
  Hunter: {
    'Beast Mastery': rangedHunter('beast-mastery'),
    Marksmanship: rangedHunter('marksmanship'),
    Survival: {
      ...rangedHunter('survival'),
      updated: null,
      flask: [AGGRESSION, PRECISION, WISDOM],
      elixirs: [AGILITY, STRENGTH, ATTACK_POWER],
      weapon: ['Elemental Sharpening Stone'],
    },
  },
  Shaman: {
    Enhancement: {
      guide: guide('shaman/enhancement', 'dps'),
      updated: null,
      flask: [SUPREME],
      food: ['Bat Hachee'],
      elixirs: [AGILITY, STRENGTH, ATTACK_POWER, SPELL_POWER],
      weapon: ['Elemental Sharpening Stone'],
      second: [HEALTH, MANA],
      potion: ['Major Mana Potion'],
      optional: [NATURE, FIRE, SHADOW, CHILI],
    },
    Elemental: {
      guide: guide('shaman/elemental', 'dps'),
      updated: '2026-12-23',
      flask: [SUPREME],
      food: SPELL_FOOD,
      elixirs: [SPELL_POWER, NATURE],
      weapon: ['Wizard Oil'],
      second: [CRIT, MANA],
      potion: CASTER_POTION,
      optional: [FIRE, RUNE, BLASTED_LANDS],
    },
    Restoration: {
      guide: guide('shaman/restoration', 'healer'),
      updated: '2026-12-04',
      flask: [WISDOM, AGGRESSION, SWIFTNESS],
      food: ["Sage's Tea"],
      elixirs: [HEALING, MANA],
      weapon: ['Lesser Mana Oil'],
      second: [CRIT],
      potion: ['Major Mana Potion'],
      optional: [HEALTH, TROLL, RUNE, BLASTED_LANDS, ALCOHOL, EXPLOSIVE],
    },
  },
  Mage: {
    Arcane: mage('arcane', '2026-12-07', [FIRE, BLASTED_LANDS]),
    Fire: mage('fire', '2026-12-07', [FIRE, BLASTED_LANDS]),
    Frost: mage('frost', '2026-12-21', []),
  },
  Warlock: {
    Affliction: warlock('affliction', []),
    Demonology: warlock('demonology', [FIRE]),
    Destruction: warlock('destruction', [FIRE]),
  },
  Priest: {
    Shadow: {
      guide: guide('priest/shadow', 'dps'),
      updated: '2026-12-11',
      flask: [SUPREME],
      food: SPELL_FOOD,
      elixirs: [SPELL_POWER, SHADOW],
      weapon: ['Wizard Oil'],
      second: [CRIT, MANA],
      potion: CASTER_POTION,
      optional: [HEALTH, RUNE, EXPLOSIVE],
    },
    Holy: healingPriest('holy', '2026-12-16'),
    Discipline: healingPriest('discipline', '2026-12-20'),
    /** Our own guess, from Shadow with Holy in its place. Wowhead has no guide for it. */
    Smite: {
      guide: null,
      updated: null,
      flask: [SUPREME],
      food: SPELL_FOOD,
      elixirs: [SPELL_POWER, HOLY],
      weapon: ['Wizard Oil'],
      second: [CRIT, MANA],
      potion: CASTER_POTION,
      optional: [HEALTH, RUNE, EXPLOSIVE],
    },
  },
};

export const consumesFor = (className: string, spec: string | null): SpecConsumes | null =>
  (spec && CONSUME_LISTS[className as ClassName]?.[spec]) || null;
