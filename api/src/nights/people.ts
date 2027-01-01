import {
  ALL_SPECS,
  type Backups,
  backupSpecs,
  type CharacterNames,
  CLASS_NAMES,
  characterKey,
  type Matches,
  matchPeople,
  type Signup,
  tidyName,
  UNSAFE_IN_NAMES,
} from '@raid/shared';
import { z } from 'zod';
import { manualId } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { type Job, type Services, settingsOf } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { writeTab } from './google-tab.ts';
import {
  type AnchorsRecord,
  currentSignups,
  getRaidNight,
  loadSheets,
  NO_ROSTERS,
  NO_SIGNUPS,
  type RostersRecord,
  type SignupsRecord,
} from './records.ts';

const SpecShape = z.object({ className: z.string(), spec: z.string() });
const findSpec = (input: z.infer<typeof SpecShape>) => {
  const spec = ALL_SPECS.find((x) => x.className === input.className && x.spec === input.spec);
  if (!spec) throw new UserError(400, 'Unknown class or spec');
  return spec;
};

export async function addSignup(s: Job, id: string, body: unknown) {
  const input = check(
    SpecShape.extend({
      name: z.string().trim().min(1).max(40),
      altOf: z.string().optional(),
    }),
    body,
  );
  const spec = findSpec(input);
  const { value: night } = await getRaidNight(s, id);
  const personId = manualId((await settingsOf(s)).salt, input.name);
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    const everyone = [...r.imported, ...r.manual];
    // Someone from Raid-Helper has another id, and two of one name can't be told apart.
    const named = currentSignups(r).some(
      (x) => x.status !== 'absent' && x.name.toLowerCase() === input.name.toLowerCase(),
    );
    if (named || everyone.some((x) => x.id === personId)) {
      throw new UserError(400, `${input.name} is already on the list`);
    }
    if (input.altOf && !everyone.some((x) => x.id === input.altOf && !x.altOf)) {
      throw new UserError(400, 'Pick the main character this alt belongs to');
    }
    const signup: Signup = {
      id: personId,
      name: input.name,
      ...spec,
      status: 'going',
      order: 1000 + r.manual.length,
      manual: true,
      ...(input.altOf ? { alt: true, altOf: input.altOf } : {}),
    };
    return { ...r, manual: [...r.manual, signup] };
  });
  s.did(
    `added ${input.name} by hand as ${input.altOf ? 'an alt, ' : ''}${spec.spec} ${spec.className}`,
    night,
  );
  await writeTab(s, id);
}

/** For a night signed up for elsewhere: everyone who reserved but is not on the list is coming. */
export async function addReservers(s: Job, id: string) {
  const { value: night } = await getRaidNight(s, id);
  if (night.eventId) {
    throw new UserError(400, 'This night has a Raid-Helper signup, so people sign up there');
  }
  if (night.status !== 'open') throw new UserError(409, 'Unlock the rosters first');
  const { salt } = await settingsOf(s);
  const sheets = await loadSheets(s, night);
  const matches = (await s.store.get<Matches>('matches', 'guild'))?.value ?? {};
  let added: Signup[] = [];
  // People without a Discord account on the sheet can only be found again by a saved match.
  let toMatch: Matches = {};
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    added = [];
    toMatch = {};
    const here = currentSignups(r);
    const known = new Set(here.map((x) => x.id));
    for (const sheet of sheets) {
      for (const { character, reserves } of matchPeople(here, sheet.reserves, matches).unmatched) {
        const [first] = reserves;
        const personId = first?.playerId ?? manualId(salt, character);
        if (!first || known.has(personId)) continue;
        known.add(personId);
        if (!first.playerId) toMatch[personId] = characterKey(character);
        const spec = ALL_SPECS.find(
          (x) => x.className === first.className && x.spec === first.spec,
        );
        added.push({
          id: personId,
          name: character,
          className: CLASS_NAMES.find((x) => x === first.className) ?? null,
          spec: spec?.spec ?? (first.spec || null),
          role: spec?.role ?? null,
          status: 'going',
          order: 1000 + r.manual.length + added.length,
          manual: true,
        });
      }
    }
    return { ...r, manual: [...r.manual, ...added] };
  });
  if (added.length === 0) throw new UserError(400, 'Everyone who reserved is already on the list');
  if (Object.keys(toMatch).length > 0) {
    await update<Matches>(s.store, 'matches', 'guild', {}, (saved) => ({ ...saved, ...toMatch }));
  }
  s.did(`added everyone who reserved: ${added.map((x) => x.name).join(', ')}`, night);
  await writeTab(s, id);
}

const CorrectionShape = z.union([
  z.object({ remove: z.literal(true) }),
  z.object({ alt: z.boolean() }),
  z.object({ original: z.literal(true) }),
  SpecShape,
]);

export async function correctSignup(s: Job, id: string, person: string, body: unknown) {
  const input = check(CorrectionShape, body);
  const { value: night } = await getRaidNight(s, id);
  if ('spec' in input) findSpec(input);
  let name = 'someone';
  const record = await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    name = [...r.imported, ...r.manual].find((x) => x.id === person)?.name ?? name;
    if ('remove' in input) return { ...r, manual: r.manual.filter((x) => x.id !== person) };
    if ('original' in input) {
      const { className: _class, spec: _spec, ...rest } = r.corrections[person] ?? {};
      return { ...r, corrections: { ...r.corrections, [person]: rest } };
    }
    const correction = { ...r.corrections[person], ...input };
    return { ...r, corrections: { ...r.corrections, [person]: correction } };
  });
  const now = currentSignups(record).find((x) => x.id === person);
  if (now && night.status === 'locked' && ('spec' in input || 'original' in input)) {
    await acceptSpec(s, id, now);
  }
  if ('remove' in input) s.did(`removed the signup of ${name}`, night);
  else if ('alt' in input) s.did(`marked ${name} as ${input.alt ? 'an alt' : 'a main'}`, night);
  else if ('original' in input) s.did(`changed ${name} back to what they signed up as`, night);
  else s.did(`changed ${name} to ${input.spec} ${input.className}`, night);
  await writeTab(s, id);
}

/** Changes since locking are flagged for officers, who don't need to hear about their own. */
async function acceptSpec(s: Job, night: string, { id, className, spec, role }: Signup) {
  if (!(await s.store.get('rosters', night))) return;
  const none: RostersRecord = { rosters: NO_ROSTERS, known: [], lockedSignups: null };
  await update<RostersRecord>(s.store, 'rosters', night, none, (r) => ({
    ...r,
    lockedSignups:
      r.lockedSignups?.map((x) => (x.id === id ? { ...x, className, spec, role } : x)) ?? null,
  }));
}

/** Matches and pairs belong to the whole guild, so any night may know the person. */
export async function namesOf(s: Services): Promise<(id: string) => string> {
  const names = new Map<string, string>();
  for (const { value } of await s.store.list<SignupsRecord>('signups')) {
    for (const x of [...value.imported, ...value.manual]) names.set(x.id, x.name);
  }
  return (id) => names.get(id) ?? 'someone';
}

export async function saveMatch(s: Job, body: unknown) {
  const input = check(z.object({ person: z.string(), character: z.string().nullable() }), body);
  const name = (await namesOf(s))(input.person);
  await update<Matches>(s.store, 'matches', 'guild', {}, (saved) => {
    const next = { ...saved };
    if (input.character) next[input.person] = characterKey(input.character);
    else delete next[input.person];
    return next;
  });
  s.did(
    input.character
      ? `matched ${name} to the character ${input.character}`
      : `undid the name match of ${name}`,
  );
}

const InGameName = z
  .string()
  .refine((x) => !UNSAFE_IN_NAMES.test(x), 'Leave out ; and |')
  .transform(tidyName)
  .pipe(z.string().min(2).max(48));

/** The full name used for invites. Null goes back to the name from softres.it. */
export async function saveCharacter(s: Job, body: unknown) {
  const input = check(z.object({ person: z.string().min(1), name: InGameName.nullable() }), body);
  const who = (await namesOf(s))(input.person);
  await update<CharacterNames>(s.store, 'characters', 'guild', {}, (saved) => {
    const next = { ...saved };
    if (input.name) next[input.person] = input.name;
    else delete next[input.person];
    return next;
  });
  s.did(
    input.name
      ? `set the in-game name of ${who} to ${input.name}`
      : `removed the in-game name of ${who}`,
  );
}

/** Replaces the specs a person can also play as one class. */
export async function saveBackups(s: Job, body: unknown) {
  const input = check(
    z.object({
      person: z.string().min(1),
      className: z.string(),
      specs: z.array(z.string()).max(5),
    }),
    body,
  );
  const specs = backupSpecs(input.className).filter((x) => input.specs.includes(x.spec));
  if (specs.length !== new Set(input.specs).size) {
    throw new UserError(
      400,
      'Pick tank or healer specs of their class, or damage specs if it can heal',
    );
  }
  const who = (await namesOf(s))(input.person);
  await update<Backups>(s.store, 'backups', 'guild', {}, (saved) => {
    const { [input.person]: own = [], ...others } = saved;
    const next = [
      ...own.filter((x) => x.className !== input.className),
      ...specs.map(({ className, spec }) => ({ className, spec })),
    ];
    return next.length > 0 ? { ...others, [input.person]: next } : others;
  });
  s.did(
    specs.length > 0
      ? `noted that ${who} can also play ${specs.map((x) => x.spec).join(' and ')} ${input.className}`
      : `noted that ${who} has no backup role as a ${input.className}`,
  );
}

/** Adds or removes someone whom splits spread evenly. */
export async function saveAnchor(s: Job, body: unknown) {
  const { person, anchor } = check(
    z.object({ person: z.string().min(1).max(64), anchor: z.boolean() }),
    body,
  );
  await update<AnchorsRecord>(s.store, 'anchors', 'guild', {}, (saved) => {
    const { [person]: _was, ...others } = saved;
    return anchor ? { ...others, [person]: true } : others;
  });
  // Without a name, so the log never shows that someone was taken off.
  s.did('changed the anchors');
}
