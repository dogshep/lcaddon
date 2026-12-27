import { randomBytes } from 'node:crypto';
import { BUFFS, RAID_TYPES, type Raid } from '@raid/shared';
import { z } from 'zod';
import type { Settings } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { sheetIdFrom } from '../imports/softres.ts';

const Range = z
  .object({ min: z.number().int().min(0).max(40), max: z.number().int().min(0).max(40).nullable() })
  .refine((r) => r.max === null || r.max >= r.min, 'the most must not be below the least');
export const TargetsShape = z.object({
  tanks: Range,
  healers: Range,
  buffs: z.array(z.enum(BUFFS.map((b) => b.id) as [string, ...string[]])),
});
export const RaidInput = z.object({
  id: z.string().max(40).optional(),
  typeId: z.enum(RAID_TYPES.map((t) => t.id) as [string, ...string[]]),
  name: z.string().trim().min(1).max(40),
  startTime: z.iso.datetime().optional(),
  sheetLink: z.string().max(200).optional(),
  targets: TargetsShape.optional(),
});

/** Random enough that nobody can guess a page link. */
export const newNightId = () => randomBytes(9).toString('base64url');

export function buildRaids(
  input: z.infer<typeof RaidInput>[],
  startTime: string,
  settings: Settings,
): Raid[] {
  // Names tie Thursday's raids to Tuesday's, so two raids cannot share one.
  if (new Set(input.map((r) => r.name.toLowerCase())).size < input.length) {
    throw new UserError(400, 'Give each raid its own name');
  }
  return input.map((r) => {
    const type = RAID_TYPES.find((t) => t.id === r.typeId);
    if (!type) throw new UserError(400, 'Unknown raid');
    return {
      id: r.id ?? randomBytes(6).toString('hex'),
      typeId: type.id,
      name: r.name,
      size: type.size,
      startTime: r.startTime ?? startTime,
      sheetId: r.sheetLink?.trim() ? sheetIdFrom(r.sheetLink) : null,
      targets: r.targets ?? settings.targets[type.id] ?? type.targets,
    };
  });
}
