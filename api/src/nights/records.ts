import {
  ALL_SPECS,
  type Award,
  type Matches,
  type Night,
  type Rosters,
  type Sheet,
  type SignedUpAs,
  type Signup,
  withMatchedNames,
} from '@raid/shared';
import { UserError } from '../errors.ts';
import type { Services } from '../services.ts';

export interface SignupsRecord {
  imported: Signup[];
  manual: Signup[];
  /** What an officer corrected, by person. */
  corrections: Record<string, { className?: string; spec?: string; alt?: boolean }>;
  refreshedAt: string | null;
  triedAt: string | null;
  error: string | null;
}

export const NO_SIGNUPS: SignupsRecord = {
  imported: [],
  manual: [],
  corrections: {},
  refreshedAt: null,
  triedAt: null,
  error: null,
};

export interface RostersRecord {
  rosters: Rosters;
  /** People on a roster as they were when it was saved, in case they cancel. */
  known: Signup[];
  /** People who raided without being on that raid's roster, as an officer added them. */
  filledIn?: Signup[];
  /** Everyone's signup when the rosters were locked. */
  lockedSignups: Signup[] | null;
  /** The reserves as they were when the night was finished. */
  finalSheets?: Sheet[];
}

export const NO_ROSTERS: Rosters = { slots: {}, benched: [] };

/** An empty list means there was no loot. No record means nobody has entered it yet. */
export interface LootRecord {
  awards: Award[];
}

/** By person. `sheet` is what the Google Sheet showed last, which tells which side changed. */
export type NotesRecord = Record<string, { text: string; sheet: string }>;

/** Everyone in the guild who helps carry a raid, by person. Only officers may ever receive it. */
export type AnchorsRecord = Record<string, true>;

export const emptySheet = (id: string): Sheet => ({
  id,
  reserves: [],
  refreshedAt: null,
  source: null,
  error: null,
});

export async function getNight(s: Services, id: string) {
  const night = await s.store.get<Night>('night', id);
  if (!night) throw new UserError(404, 'There is no raid night at this link');
  return night;
}

/** For changing what only a raid night has, such as its rosters. */
export async function getRaidNight(s: Services, id: string) {
  const night = await getNight(s, id);
  if (night.value.lootOnly) throw new UserError(409, 'This only holds loot, not a raid night');
  return night;
}

/** Officer corrections win over what Raid-Helper says. */
export function currentSignups(record: SignupsRecord): Signup[] {
  return [...record.imported, ...record.manual].map((signup) => {
    const fix = record.corrections[signup.id];
    const spec = fix && ALL_SPECS.find((x) => x.className === fix.className && x.spec === fix.spec);
    return { ...signup, ...spec, ...(fix?.alt === undefined ? {} : { alt: fix.alt }) };
  });
}

/** What people signed up as, for those whose class or spec an officer changed. */
export function signedUpAs(record: SignupsRecord): Record<string, SignedUpAs> {
  const now = new Map(currentSignups(record).map((x) => [x.id, x]));
  return Object.fromEntries(
    [...record.imported, ...record.manual]
      .filter((x) => x.className !== now.get(x.id)?.className || x.spec !== now.get(x.id)?.spec)
      .map(({ id, className, spec, role }) => [id, { className, spec, role }]),
  );
}

export const sheetIds = (night: Night) => [
  ...new Set(night.raids.flatMap((r) => (r.sheetId ? [r.sheetId] : []))),
];

/** The sheets a night had before it went to MS > OS. They still know people's characters. */
const asideIds = (night: Night) => [
  ...new Set(night.raids.flatMap((r) => (r.sheetAside ? [r.sheetAside] : []))),
];

export const loadSheetsAside = (s: Services, night: Night) => readSheets(s, asideIds(night));

export const loadSheets = (s: Services, night: Night) => readSheets(s, sheetIds(night));

async function readSheets(s: Services, ids: string[]): Promise<Sheet[]> {
  return Promise.all(
    ids.map(async (id) => (await s.store.get<Sheet>('sheet', id))?.value ?? emptySheet(id)),
  );
}

/** What the page calls these people, for the activity log and messages. */
export async function shownNames(
  s: Services,
  night: Night,
  people: Signup[],
): Promise<Map<string, string>> {
  const [sheets, aside, matches] = await Promise.all([
    loadSheets(s, night),
    loadSheetsAside(s, night),
    s.store.get<Matches>('matches', 'guild'),
  ]);
  return new Map(
    withMatchedNames(people, [...sheets, ...aside], matches?.value ?? {}).map((x) => [
      x.id,
      x.name,
    ]),
  );
}
