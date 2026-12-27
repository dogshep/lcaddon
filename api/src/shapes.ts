import { z } from 'zod';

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
