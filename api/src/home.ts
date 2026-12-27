import { type HomeView, type Night, upcoming } from '@raid/shared';
import { type Services, settingsOf } from './services.ts';
import { loadTrophies } from './trophies.ts';

/** Anyone can read this, so each field is named here and nothing else is sent. */
export async function homeView(s: Services): Promise<HomeView> {
  const [nights, settings, { trophies }] = await Promise.all([
    s.store.list<Night>('night'),
    settingsOf(s),
    loadTrophies(s),
  ]);
  return {
    nights: upcoming(
      nights.map((n) => n.value),
      s.now(),
    ).map(({ id, title, startTime, eventId, raids }) => {
      const sheets = new Map<string, string[]>();
      for (const { sheetId, name } of raids) {
        if (sheetId) sheets.set(sheetId, [...(sheets.get(sheetId) ?? []), name]);
      }
      return {
        id,
        title,
        startTime,
        eventId,
        sheets: [...sheets].map(([sheet, names]) => ({ id: sheet, raids: names })),
      };
    }),
    links: settings.links ?? [],
    trophies,
  };
}
