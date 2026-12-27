import { GAMES, type GameId, type TrophiesView, type Trophy } from '@raid/shared';
import { z } from 'zod';
import type { Job, Services } from './services.ts';
import { check, listChanges, WebLink } from './shapes.ts';

const SaveShape = z.object({
  version: z.string().nullable(),
  trophies: z
    .array(
      z.object({
        game: z.enum(GAMES.map((g) => g.id) as [GameId, ...GameId[]]),
        title: z.string().trim().min(1).max(80),
        result: z.string().trim().min(1).max(20),
        detail: z.string().trim().min(1).max(80).nullable(),
        month: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Write the month like 2024-06')
          .nullable(),
        url: WebLink.nullable(),
      }),
    )
    .max(60),
});

export async function loadTrophies(s: Services): Promise<TrophiesView> {
  const saved = await s.store.get<Trophy[]>('trophies', 'guild');
  return { trophies: saved?.value ?? [], version: saved?.version ?? null };
}

export async function saveTrophies(s: Job, body: unknown): Promise<TrophiesView> {
  const { version, trophies } = check(SaveShape, body);
  const before = await loadTrophies(s);
  const saved = await s.store.put('trophies', 'guild', trophies, version);
  const parts = listChanges(before.trophies, trophies, (t) => t.title, 'trophy', 'trophies');
  if (parts.length > 0) s.did(parts.join('; '));
  return { trophies, version: saved };
}
