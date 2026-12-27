import { z } from 'zod';
import { UserError } from './errors.ts';

export const DiscordId = z.string().regex(/^\d{17,20}$/);

/** Another site may leave the sheet out, and an odd value counts as left out. */
export const SheetId = z
  .string()
  .regex(/^[A-Za-z0-9]{5,16}$/)
  .nullish()
  .catch(null);

/** Reads JSON that another site sent. Null if it is not JSON or does not have this shape. */
export function parse<T>(shape: z.ZodType<T>, text: string): T | null {
  try {
    return shape.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Reads what an officer sent, or says which part is wrong. */
export function check<T>(shape: z.ZodType<T>, body: unknown): T {
  const result = shape.safeParse(body);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new UserError(400, `Check ${issue?.path.join(' ') || 'the form'}: ${issue?.message}`);
}

/** Shown to everyone as a link, so an address that runs code must never pass. */
export const WebLink = z
  .string()
  .trim()
  .max(300)
  .refine(
    (text) => text.startsWith('https://') && URL.canParse(text),
    'Use an address that starts with https://',
  );

/** Says what changed in a list, for the activity log. */
export function listChanges<T>(
  before: T[],
  after: T[],
  nameOf: (item: T) => string,
  one: string,
  many: string,
): string[] {
  const texts = (list: T[]) => new Set(list.map((x) => JSON.stringify(x)));
  const [old, now] = [texts(before), texts(after)];
  const gone = before.filter((x) => !now.has(JSON.stringify(x))).map(nameOf);
  const fresh = after.filter((x) => !old.has(JSON.stringify(x))).map(nameOf);
  const parts = [
    ...fresh.map((name) => `${gone.includes(name) ? 'changed' : 'added'} the ${one} ${name}`),
    ...gone.filter((name) => !fresh.includes(name)).map((name) => `removed the ${one} ${name}`),
  ];
  if (parts.length === 0 && JSON.stringify(before) !== JSON.stringify(after)) {
    parts.push(`changed the order of the ${many}`);
  }
  return parts;
}
