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
