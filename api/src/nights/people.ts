import {
  ALL_SPECS,
  type CharacterNames,
  characterKey,
  type Matches,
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
import { getNight, NO_SIGNUPS, type SignupsRecord } from './records.ts';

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
  const { value: night } = await getNight(s, id);
  const personId = manualId((await settingsOf(s)).salt, input.name);
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    const everyone = [...r.imported, ...r.manual];
    if (everyone.some((x) => x.id === personId)) {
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

const CorrectionShape = z.union([
  z.object({ remove: z.literal(true) }),
  z.object({ alt: z.boolean() }),
  SpecShape,
]);

export async function correctSignup(s: Job, id: string, person: string, body: unknown) {
  const input = check(CorrectionShape, body);
  const { value: night } = await getNight(s, id);
  if ('spec' in input) findSpec(input);
  let name = 'someone';
  await update<SignupsRecord>(s.store, 'signups', id, NO_SIGNUPS, (r) => {
    name = [...r.imported, ...r.manual].find((x) => x.id === person)?.name ?? name;
    if ('remove' in input) return { ...r, manual: r.manual.filter((x) => x.id !== person) };
    const correction = { ...r.corrections[person], ...input };
    return { ...r, corrections: { ...r.corrections, [person]: correction } };
  });
  if ('remove' in input) s.did(`removed the signup of ${name}`, night);
  else if ('alt' in input) s.did(`marked ${name} as ${input.alt ? 'an alt' : 'a main'}`, night);
  else s.did(`changed ${name} to ${input.spec} ${input.className}`, night);
  await writeTab(s, id);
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
