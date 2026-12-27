/**
 * What drops in each raid, by raid type: item number to name. The lists may be incomplete. An item
 * that is missing still works, because its softres.it sheet or the officer says where it is from.
 */
export const RAID_ITEMS: Record<string, Record<number, string>> = {
  'onyxias-lair': {
    17064: 'Shard of the Scale',
    17067: 'Ancient Cornerstone Grimoire',
    17068: 'Deathbringer',
    17078: 'Sapphiron Drape',
    17966: 'Onyxia Hide Backpack',
    18422: 'Head of Onyxia',
    18423: 'Head of Onyxia',
    18813: 'Ring of Binding',
    228162: 'Deceit',
    278548: 'Sash of the Broodmother',
    278550: "Regent's Veil",
    278551: "Matron's Call",
    278552: 'Grips of Influence',
    279031: 'Corrupted Helm of the Warden',
    279032: 'Corrupted Helm of the Sentinel',
  },
  'hyjal-summit': {
    18202: "Eskhandar's Left Claw",
    278203: 'Moonwoven Leggings',
    278210: 'Moonwake Bands',
    278213: 'Stormroot Bindings',
    278239: 'Grips of Fading Life',
    278254: 'Footwraps of the Fallen Watch',
    278270: "Decayer's Drape",
    278271: 'Seed of Unreason',
    278419: 'Old Gloomlurker Eye',
    278424: 'Girdle of the Drowned',
    278499: 'Kindred Bands',
    278504: "Gharalis' Nightmare",
    278511: 'Kaldorei Resistance Leggings',
    279485: 'Gloves of Unbound Thought',
    279516: 'Overgrowth Leggings',
  },
  'barrow-deeps': {
    275985: 'Unsullied Owl Statuette',
    277172: 'Corrupted Chillhowl Shard',
    277174: 'Corrupted Dreadspinner Shard',
    277175: 'Corrupted Tangleclaw Shard',
    277178: 'Corrupted Sorrowful Shard',
    277179: 'Corrupted Amethrax Shard',
    278555: 'Deepscar Knucklebreaker',
    278656: 'Snowrunners',
    278927: 'Purified Loop',
    278936: 'Mask of the Dreadmother',
    278939: 'The Hanging Thread',
    278992: 'Barrow Bastion',
    279512: 'Ring of Feral Hunger',
  },
};

/** Items whose name is known, but not yet the raid they drop in. */
const RAID_UNKNOWN: Record<number, string> = {
  278226: 'Wand of Forgotten Wails',
  278227: 'Dreadmire Hatchet',
  278236: 'Robe of Withered Boughs',
  278250: 'Sporebloom Bracers',
  278519: 'Votive Ring',
  278932: 'Undertow Legplates',
  280206: 'Abysswalker Greathammer',
};

const NAMES: Record<number, string> = Object.assign({}, RAID_UNKNOWN, ...Object.values(RAID_ITEMS));

/** Empty if the item is in no list. */
export const itemName = (id: number) => NAMES[id] ?? '';
