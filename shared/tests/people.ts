import {
  ALL_SPECS,
  type Person,
  RAID_TYPES,
  type Raid,
  type Reserve,
  type Role,
  type Rosters,
} from '../src/index.ts';

export const NO_RULES = { importantItems: [], pairs: [], anchors: [] };
export const EMPTY: Rosters = { slots: {}, benched: [] };
export const START = '2027-01-06T01:00:00.000Z';

export const reserve = (itemId: number, item = `Item ${itemId}`): Reserve => ({
  character: '',
  playerId: null,
  className: '',
  spec: '',
  itemId,
  item,
  boss: 'Test Boss',
});

/** Made-up people: a list of role counts, each role cycling through its specs. */
export function crowd(counts: Partial<Record<Role, number>>): Person[] {
  const people: Person[] = [];
  for (const [role, n] of Object.entries(counts)) {
    const specs = ALL_SPECS.filter((s) => s.role === role);
    for (let i = 0; i < n; i++) {
      const spec = specs[i % specs.length];
      people.push({
        id: `${role}-${i}`,
        name: `${role} ${i}`,
        className: spec?.className ?? null,
        spec: spec?.spec ?? null,
        role: role as Role,
        status: 'going',
        order: people.length,
        character: null,
        reserves: [],
      });
    }
  }
  return people;
}

export function raid(typeId: string, id: string, startTime = START): Raid {
  const type = RAID_TYPES.find((t) => t.id === typeId);
  if (!type) throw new Error(`No raid type ${typeId}`);
  return {
    id,
    typeId,
    name: id,
    size: type.size,
    startTime,
    sheetId: null,
    targets: type.targets,
  };
}

export const twoHyjals = () => [raid('hyjal-summit', 'r1'), raid('hyjal-summit', 'r2')];

export const ids = (rosters: Rosters, raidId: string) =>
  (rosters.slots[raidId] ?? []).flatMap((s) => (s ? [s.id] : []));
