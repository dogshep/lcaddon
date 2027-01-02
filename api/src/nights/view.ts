import {
  type Backups,
  type CharacterNames,
  continuesRaid,
  type Excuses,
  type Flag,
  inGameName,
  type Matches,
  matchPeople,
  type Night,
  type NightSummary,
  type NightView,
  type SaveEntry,
  type Sheet,
  type Signup,
  shortDate,
  weekOf,
  withMatchedNames,
} from '@raid/shared';
import { loadSettings } from '../auth/officer.ts';
import { spreadsheetLink } from '../google-sheet.ts';
import type { Services } from '../services.ts';
import { postState } from '../setup/roster-message.ts';
import { earlierNights } from './earlier.ts';
import type { TabRecord } from './google-tab.ts';
import { itemsFor } from './items.ts';
import { jobsFor } from './jobs.ts';
import { missingFrom } from './missing.ts';
import {
  type AnchorsRecord,
  currentSignups,
  getNight,
  type LootRecord,
  loadSheets,
  loadSheetsAside,
  NO_ROSTERS,
  NO_SIGNUPS,
  type NotesRecord,
  type RostersRecord,
  type SignupsRecord,
  signedUpAs,
} from './records.ts';
import { seenFor } from './seen.ts';
import { missedMarker, tenManFrom } from './ten-man.ts';
import type { VodsRecord } from './vods.ts';
import { otherNightsOf } from './week.ts';

function flagsSince(before: Signup[] | null, now: Signup[]): Flag[] {
  if (!before) return [];
  const active = (x: Signup | undefined) => x && x.status !== 'absent' && x.status !== 'bench';
  const old = new Map(before.map((x) => [x.id, x]));
  const fresh = new Map(now.map((x) => [x.id, x]));
  const flags: Flag[] = [];
  for (const x of now) {
    const was = old.get(x.id);
    if (active(x) && !active(was)) flags.push({ id: x.id, name: x.name, kind: 'new' });
    else if (was && active(x) && (was.spec !== x.spec || was.className !== x.className)) {
      flags.push({ id: x.id, name: x.name, kind: 'changed' });
    }
  }
  for (const x of before) {
    if (active(x) && !active(fresh.get(x.id))) {
      flags.push({ id: x.id, name: x.name, kind: 'cancelled' });
    }
  }
  return flags;
}

export async function view(s: Services, id: string, officer: boolean): Promise<NightView> {
  const night = await getNight(s, id);
  const [
    { value: settings, version: settingsVersion },
    signupsRecord,
    rostersRecord,
    sheets,
    aside,
    matches,
    saves,
    tab,
    notes,
    characters,
    backups,
    anchors,
    loot,
    lootTab,
    jobs,
    vods,
    excuses,
  ] = await Promise.all([
    loadSettings(s.store),
    s.store.get<SignupsRecord>('signups', id),
    s.store.get<RostersRecord>('rosters', id),
    loadSheets(s, night.value),
    loadSheetsAside(s, night.value),
    s.store.get<Matches>('matches', 'guild'),
    savesFor(s, night.value),
    s.store.get<TabRecord>('tab', id),
    s.store.get<NotesRecord>('notes', id),
    s.store.get<CharacterNames>('characters', 'guild'),
    officer ? s.store.get<Backups>('backups', 'guild') : null,
    officer ? s.store.get<AnchorsRecord>('anchors', 'guild') : null,
    s.store.get<LootRecord>('loot', id),
    officer ? s.store.get<TabRecord>('tab', 'loot') : null,
    jobsFor(s, night.value, officer),
    officer ? s.store.get<VodsRecord>('vods', id) : null,
    officer ? s.store.get<Excuses>('excuses', id) : null,
  ]);
  const record = signupsRecord?.value ?? NO_SIGNUPS;
  const shownSheets =
    (night.value.status === 'finished' && rostersRecord?.value.finalSheets) || sheets;
  const named = (people: Signup[]) =>
    withMatchedNames(people, [...shownSheets, ...aside], matches?.value ?? {});
  const signups = named(currentSignups(record));
  const here = new Set(signups.map((x) => x.id));
  const gone = named((rostersRecord?.value.known ?? []).filter((x) => !here.has(x.id)));
  const known = new Set([...here, ...gone.map((x) => x.id)]);
  const lockedSignups = rostersRecord?.value.lockedSignups ?? null;
  const cameToo = new Set(Object.values(night.value.raided ?? {}).flat());
  const data: NightView = {
    night: night.value,
    nightVersion: night.version,
    signups,
    signupsRefreshedAt: record.refreshedAt,
    signupsError: record.error,
    sheets: shownSheets,
    rosters: rostersRecord?.value.rosters ?? NO_ROSTERS,
    rostersVersion: rostersRecord?.version ?? null,
    gone,
    filledIn: named(
      (rostersRecord?.value.filledIn ?? []).filter((x) => cameToo.has(x.id) && !known.has(x.id)),
    ),
    flags:
      night.value.status === 'locked'
        ? flagsSince(lockedSignups && named(lockedSignups), signups)
        : [],
    matches: Object.fromEntries(
      Object.entries(matches?.value ?? {}).filter(([person]) => here.has(person)),
    ),
    characters: {
      ...namesOn(aside, [...signups, ...gone], matches?.value ?? {}),
      ...Object.fromEntries(
        Object.entries(characters?.value ?? {}).filter(([person]) => known.has(person)),
      ),
    },
    seen: await seenFor(s, [...signups, ...gone]),
    importantItems: settings.importantItems,
    saves: saves.filter((x) => here.has(x.id)),
    loot: loot ? { awards: loot.value.awards, version: loot.version } : null,
    items: await itemsFor(
      s,
      (loot?.value.awards ?? []).map((a) => a.itemId),
    ),
    jobs: jobs.saved,
    jobsFailed: jobs.failed,
    officer: null,
  };
  if (!officer) return data;
  const nights =
    night.value.status === 'finished'
      ? []
      : (await s.store.list<Night>('night')).map((x) => x.value);
  const mark = await missedMarker(s, night.value, nights, characters?.value ?? {});
  return {
    ...data,
    officer: {
      pairs: settings.pairs,
      settingsVersion,
      notes: Object.fromEntries(
        Object.entries(notes?.value ?? {}).flatMap(([person, { text }]) =>
          text ? [[person, text]] : [],
        ),
      ),
      backups: Object.fromEntries(
        Object.entries(backups?.value ?? {}).filter(([person]) => known.has(person)),
      ),
      anchors: Object.keys(anchors?.value ?? {}).filter((person) => known.has(person)),
      signedUpAs: signedUpAs(record),
      unfinished: unfinishedBefore(night.value, nights),
      otherNights: await otherNightsOf(s, data, nights),
      hasEarlier: (await earlierNights(s, night.value, nights, 1)).length > 0,
      google: settings.spreadsheetId
        ? {
            link: spreadsheetLink(settings.spreadsheetId),
            writtenAt: tab?.value.writtenAt ?? null,
            error: tab?.value.error ?? (loot && lootTab?.value.error) ?? null,
          }
        : null,
      discordPost: await postState(s, data),
      missedLastWeek: mark(signups).flatMap((x) => (x.missed ? x.id : [])),
      missing: await missingFrom(s, data, nights, characters?.value ?? {}),
      tenMan: await tenManFrom(
        s,
        night.value,
        nights,
        characters?.value ?? {},
        backups?.value ?? {},
      ),
      jobLists: jobs.lists,
      jobsBefore: jobs.before,
      vods: vods?.value.vods ?? [],
      excuses: excuses?.value ?? {},
    },
  };
}

/** Full in-game names from sheets set aside, which the addon still needs for invites. */
function namesOn(sheets: Sheet[], people: Signup[], matches: Matches): CharacterNames {
  return Object.fromEntries(
    sheets.flatMap(({ reserves }) =>
      matchPeople(people, reserves, matches).people.flatMap((p) => {
        const name = inGameName(p, {});
        return name ? [[p.id, name]] : [];
      }),
    ),
  );
}

export const summary = ({
  id,
  title,
  startTime,
  status,
  raids,
  lootOnly,
}: Night): NightSummary => ({
  id,
  title,
  startTime,
  status,
  raids: raids.map(({ typeId, sheetId }) => ({ typeId, sheetId })),
  ...(lootOnly ? { lootOnly } : {}),
});

/**
 * Saves from the other nights of this raid week. Two separate 10-player nights often both have a
 * Group 1, so a save from a separate run also says its date. Then it never counts as this raid.
 */
export async function savesFor(s: Services, night: Night): Promise<SaveEntry[]> {
  const week = await s.store.get<SaveEntry[]>('saves', weekOf(night.startTime));
  const saves = (week?.value ?? []).filter((x) => x.nightId !== night.id);
  const ids = [...new Set(saves.map((x) => x.nightId))];
  const others = new Map(
    (await Promise.all(ids.map((id) => s.store.get<Night>('night', id)))).flatMap((x) =>
      x ? [[x.value.id, x.value]] : [],
    ),
  );
  return saves.map((x) => {
    const other = others.get(x.nightId);
    return !other || continuesRaid(other, night, x.typeId)
      ? x
      : { ...x, raid: `${x.raid}, ${shortDate(other.startTime)}` };
  });
}

/** What people without an officer link get. Who raided and who didn't is for officers. */
export async function publicView(s: Services, id: string): Promise<NightView> {
  const { filledIn: _, night, ...data } = await view(s, id, false);
  const { raided: __, ...shown } = night;
  return { ...data, night: shown };
}

/** What reviewers get: what anyone gets, who raided and the VODs. Nothing else of the officers'. */
export async function reviewerView(s: Services, id: string): Promise<NightView> {
  const [data, vods] = await Promise.all([view(s, id, false), s.store.get<VodsRecord>('vods', id)]);
  return { ...data, reviewer: { vods: vods?.value.vods ?? [] } };
}

/** Earlier nights that this one continues. Separate runs don't wait for each other. */
function unfinishedBefore(night: Night, nights: Night[]): NightSummary[] {
  return nights
    .filter(
      (other) =>
        other.id !== night.id &&
        other.status !== 'finished' &&
        other.startTime < night.startTime &&
        night.raids.some((r) => continuesRaid(other, night, r.typeId)),
    )
    .map(summary);
}

export async function list(s: Services): Promise<NightSummary[]> {
  return (await s.store.list<Night>('night'))
    .map((x) => summary(x.value))
    .sort((a, b) => b.startTime.localeCompare(a.startTime));
}
