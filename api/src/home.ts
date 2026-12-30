import { type HomeView, type Night, upcoming } from '@raid/shared';
import { currentSignups, type SignupsRecord } from './nights/records.ts';
import { type Services, settingsOf } from './services.ts';
import { loadTrophies } from './trophies.ts';

async function signedUp(s: Services, night: Night): Promise<number | null> {
  const record = (await s.store.get<SignupsRecord>('signups', night.id))?.value;
  if (!record || (!record.refreshedAt && record.manual.length === 0)) return null;
  return currentSignups(record).filter((p) => p.status !== 'absent').length;
}

/** Anyone can read this, so each field is named here and nothing else is sent. */
export async function homeView(s: Services): Promise<HomeView> {
  const [nights, settings, { trophies }] = await Promise.all([
    s.store.list<Night>('night'),
    settingsOf(s),
    loadTrophies(s),
  ]);
  const listed = upcoming(
    nights.map((n) => n.value),
    s.now(),
  );
  const counts = await Promise.all(listed.map((night) => signedUp(s, night)));
  return {
    nights: listed.map(({ id, title, startTime, eventId, raids }, i) => {
      const sheets = new Map<string, string[]>();
      for (const { sheetId, name } of raids) {
        if (sheetId) sheets.set(sheetId, [...(sheets.get(sheetId) ?? []), name]);
      }
      return {
        id,
        title,
        startTime,
        eventId,
        signedUp: counts[i] ?? null,
        sheets: [...sheets].map(([sheet, names]) => ({ id: sheet, raids: names })),
      };
    }),
    links: settings.links ?? [],
    trophies,
  };
}
