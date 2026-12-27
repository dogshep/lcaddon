import type { Targets } from '../types.ts';
import { DEFAULT_BUFFS } from './buffs.ts';

export interface RaidType {
  id: string;
  name: string;
  size: number;
  targets: Targets;
}

const targets = (tanks: [number, number | null], healers: [number, number | null]): Targets => ({
  tanks: { min: tanks[0], max: tanks[1] },
  healers: { min: healers[0], max: healers[1] },
  buffs: DEFAULT_BUFFS,
});

export const RAID_TYPES: RaidType[] = [
  { id: 'hyjal-summit', name: 'Hyjal Summit', size: 20, targets: targets([2, 3], [4, 5]) },
  { id: 'barrow-deeps', name: 'Barrow Deeps', size: 10, targets: targets([2, 2], [2, 2]) },
  { id: 'onyxias-lair', name: "Onyxia's Lair", size: 40, targets: targets([2, null], [3, null]) },
];
