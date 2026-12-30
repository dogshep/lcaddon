import { type LootRuleOptions, type Night, RAID_TYPES, type Raid, weekOf } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { eventAddress } from '../imports/raid-helper.ts';
import { sheetIdFrom } from '../imports/softres.ts';
import type { Job, Services } from '../services.ts';
import { isOurs, withLootLine } from '../setup/loot-line.ts';
import { updateSent } from '../setup/post-rosters.ts';
import { editEvent, Refused, Unsure } from '../setup/raid-helper-api.ts';
import { check, parse, SheetId } from '../shapes.ts';
import { update, VersionConflict } from '../storage/store.ts';
import { writeTab } from './google-tab.ts';
import { getRaidNight } from './records.ts';
import { refresh } from './refresh.ts';
import { summary } from './view.ts';

const SwitchShape = z.object({
  version: z.string(),
  rule: z.enum(['reserves', 'ms-os']),
  /** Only for a night that has no sheet to go back to. */
  sheet: z
    .discriminatedUnion('kind', [
      z.object({
        kind: z.literal('new'),
        reserveLimit: z.number().int().min(1).max(10),
        discordLogin: z.boolean(),
      }),
      z.object({ kind: z.literal('night'), nightId: z.string().max(64) }),
      /** By kind of raid, because each needs a sheet of its own. */
      z.object({ kind: z.literal('links'), links: z.record(z.string(), z.string().max(200)) }),
    ])
    .optional(),
});
type SheetChoice = NonNullable<z.infer<typeof SwitchShape>['sheet']>;

const Signup = z.object({ description: z.string().catch(''), softresId: SheetId });

async function readSignup(s: Services, eventId: string) {
  const signup = parse(Signup, await s.get(eventAddress(eventId)));
  if (!signup) throw new UserError(502, 'Raid-Helper sent data this tool does not understand');
  return signup;
}

/** The one kind of raid that Raid-Helper could make a sheet for, or null. */
function sheetRaid(night: Night) {
  const [typeId, ...others] = new Set(night.raids.map((r) => r.typeId));
  return others.length > 0 ? null : (RAID_TYPES.find((t) => t.id === typeId)?.softres ?? null);
}

export async function options(s: Services, id: string): Promise<LootRuleOptions> {
  const { value: night } = await getRaidNight(s, id);
  const signup = !night.eventId
    ? 'none'
    : await readSignup(s, night.eventId).then(
        ({ description }) => (isOurs(description, night) ? 'planner' : 'other'),
        () => 'unread' as const,
      );
  const types = new Set(night.raids.map((r) => r.typeId));
  const nights = (await s.store.list<Night>('night'))
    .map((x) => x.value)
    .filter(
      (n) =>
        n.id !== id &&
        weekOf(n.startTime) === weekOf(night.startTime) &&
        n.raids.some((r) => types.has(r.typeId) && r.sheetId),
    );
  return {
    signup,
    canMakeSheet: s.raidHelper !== null && signup === 'planner' && sheetRaid(night) !== null,
    nights: nights.map(summary).sort((a, b) => a.startTime.localeCompare(b.startTime)),
  };
}

/** Long enough for a sheet that was made without an answer to show on the signup. */
const MAKING_MS = 60_000;

/** Makes one sheet for the signup. Trying again finds that one instead of making another. */
async function makeSheet(s: Job, night: Night, wanted: SheetChoice & { kind: 'new' }) {
  const { raidHelper } = s;
  const raid = sheetRaid(night);
  if (!raidHelper || !night.eventId || !raid) {
    throw new UserError(400, "Raid-Helper can't make a sheet for this night. Paste a link instead");
  }
  const busy = new UserError(
    400,
    'A sheet is already being made for this night. Try again in a minute',
  );
  const tries = await s.store.get<{ at: string }>('new-sheet', night.id);
  if (tries && s.now().getTime() - new Date(tries.value.at).getTime() < MAKING_MS) throw busy;
  const { description, softresId } = await readSignup(s, night.eventId);
  if (softresId) return softresId;
  if (!isOurs(description, night)) {
    throw new UserError(400, 'The planner did not post this signup. Paste a sheet link instead');
  }
  // Saved first, so two officers or two tries can never make two sheets.
  await s.store
    .put('new-sheet', night.id, { at: s.now().toISOString() }, tries?.version ?? null)
    .catch((error) => {
      throw error instanceof VersionConflict ? busy : error;
    });
  try {
    const { sheetId } = await editEvent(raidHelper, night.eventId, {
      sheet: { ...wanted, raid },
    });
    const found = sheetId ?? (await readSignup(s, night.eventId)).softresId;
    if (found) return found;
  } catch (error) {
    if (error instanceof Refused) {
      await s.store.remove('new-sheet', night.id);
      throw new UserError(502, `${error.message}. Nothing was changed. Paste a sheet link instead`);
    }
    if (!(error instanceof Unsure || error instanceof UserError)) throw error;
  }
  throw new UserError(
    502,
    'Raid-Helper did not say whether it made the sheet. Try again in a minute, or paste a link. The loot rule has not changed',
  );
}

async function withSheets(s: Job, night: Night, choice: SheetChoice | undefined): Promise<Raid[]> {
  if (night.raids.some((r) => r.sheetAside)) {
    return night.raids.map(({ sheetAside, ...r }) => ({ ...r, sheetId: sheetAside ?? r.sheetId }));
  }
  let sheetOf: (raid: Raid) => string | null;
  if (choice?.kind === 'new') {
    const made = await makeSheet(s, night, choice);
    sheetOf = () => made;
  } else if (choice?.kind === 'night') {
    const other = (await s.store.get<Night>('night', choice.nightId))?.value;
    sheetOf = (raid) =>
      other?.raids.find((r) => r.typeId === raid.typeId && r.sheetId)?.sheetId ?? null;
  } else {
    sheetOf = (raid) => {
      const link = choice?.links[raid.typeId]?.trim();
      return link ? sheetIdFrom(link) : null;
    };
  }
  const raids = night.raids.map((r) => ({ ...r, sheetId: sheetOf(r) }));
  if (raids.every((r) => !r.sheetId)) throw new UserError(400, 'Choose a softres.it sheet first');
  return raids;
}

/** Makes the signup in Discord name the night's loot rule. */
async function tellSignup(s: Job, id: string) {
  const { value: night } = await getRaidNight(s, id);
  if (!night.signupBehind || !night.eventId) return;
  const { description } = await readSignup(s, night.eventId);
  const wanted = withLootLine(description, night);
  // A signup made by hand keeps its text. The officer was told to change it.
  if (isOurs(description, night) && wanted !== description) {
    if (!s.raidHelper) throw new UserError(409, 'The Raid-Helper key is not saved in Azure yet');
    await editEvent(s.raidHelper, night.eventId, { description: wanted }).catch((error) => {
      const known = error instanceof Refused || error instanceof Unsure;
      throw known ? new UserError(502, error.message) : error;
    });
    s.did('changed the loot rule in the signup', night);
  }
  await update<Night>(s.store, 'night', id, night, (now) => {
    // Someone may have switched again meanwhile, and that is not in Discord yet.
    if (withLootLine(description, now) !== wanted) return now;
    const { signupBehind: _, ...told } = now;
    return told;
  });
}

export async function switchRule(s: Job, id: string, body: unknown) {
  const { version, rule, sheet } = check(SwitchShape, body);
  const { value: night, version: current } = await getRaidNight(s, id);
  if (version !== current) throw new VersionConflict();
  if (night.status === 'finished') throw new UserError(400, 'Reopen the night first');
  const toMsOs = rule === 'ms-os';
  // A night without either rule, such as one planned without a sheet, can get both.
  const already = toMsOs ? night.msOs : !night.msOs && night.raids.some((r) => r.sheetId);
  if (already) {
    throw new UserError(400, `This night already uses ${toMsOs ? 'MS > OS' : 'soft reserves'}`);
  }
  const { msOs: _, sheetMissing: __, ...rest } = night;
  const next: Night = {
    ...rest,
    ...(toMsOs && { msOs: true }),
    ...(night.eventId && { signupBehind: true }),
    raids: toMsOs
      ? night.raids.map(({ sheetId, ...r }) => ({
          ...r,
          sheetId: null,
          ...(sheetId && { sheetAside: sheetId }),
        }))
      : await withSheets(s, night, sheet),
  };
  await s.store.put('night', id, next, version);
  s.did(`switched loot to ${toMsOs ? 'MS > OS' : 'soft reserves'}`, next);

  // The rule is saved. From here on, whatever fails is shown on the page and can be tried again.
  const quietly = (error: unknown) => {
    if (!(error instanceof UserError)) s.log(error);
  };
  await tellSignup(s, id).catch(quietly);
  if (toMsOs) await writeTab(s, id);
  else await refresh(s, id, true);
  await updateSent(s, id).catch(quietly);
}

export async function retrySignup(s: Job, id: string) {
  await tellSignup(s, id);
}
