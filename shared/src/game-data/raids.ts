import type { Targets } from '../types.ts';
import { DEFAULT_BUFFS } from './buffs.ts';

export interface RaidType {
  id: string;
  name: string;
  /** For narrow places, like a column title. */
  short: string;
  size: number;
  /** What Raid-Helper calls this raid's softres.it sheet, or null while it cannot make one. */
  softres: string | null;
  targets: Targets;
  /** Healers above the most it needs only get a spot if they can also play damage. */
  noSpareHealers?: true;
}

const targets = (tanks: [number, number | null], healers: [number, number | null]): Targets => ({
  tanks: { min: tanks[0], max: tanks[1] },
  healers: { min: healers[0], max: healers[1] },
  buffs: DEFAULT_BUFFS,
});

export const RAID_TYPES: RaidType[] = [
  {
    id: 'hyjal-summit',
    name: 'Hyjal Summit',
    short: 'Hyj',
    size: 20,
    softres: 'hyjalsummit',
    targets: targets([2, 3], [4, 5]),
  },
  {
    id: 'barrow-deeps',
    name: 'Barrow Deeps',
    short: 'Bar',
    size: 10,
    softres: 'barrowdeeps',
    targets: targets([2, 2], [2, 2]),
    noSpareHealers: true,
  },
  {
    id: 'onyxias-lair',
    name: "Onyxia's Lair",
    short: 'Ony',
    size: 40,
    softres: 'onyxia-forever',
    targets: targets([2, null], [3, null]),
  },
];
