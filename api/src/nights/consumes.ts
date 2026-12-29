import { randomBytes } from 'node:crypto';
import {
  type CharacterNames,
  type ConsumeNight,
  type ConsumeNights,
  type FoundLog,
  inGameName,
  matchPeople,
  type Night,
  type SavedLogs,
  specNamed,
} from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { type ReadReport, readReport, reportCode, reportLink } from '../imports/warcraft-logs.ts';
import type { Job, Services } from '../services.ts';
import { check } from '../shapes.ts';
import { VersionConflict } from '../storage/store.ts';
import { getNight } from './records.ts';
import { view as nightView } from './view.ts';

const MAX_REPORTS = 4;
/** A raid can start late and end after midnight. */
const SAME_EVENING_MS = 14 * 3_600_000;

/** The reports of a night, or one report on its own. What was found in each one is a record of its own, because it is long. */
interface LogsRecord {
  /** Raiders open the results by this, so they never get the link to the night's page. */
  openId: string;
  /** The report's own name and date, when no raid night has it. */
  own?: { title: string; startTime: string };
  reports: { id: string; code: string; title: string; readAt: string; uploading: boolean }[];
  picked: Record<string, string>;
}

const newId = () => randomBytes(12).toString('base64url');

/** Newest first. Raiders only get nights with results. */
export async function listNights(s: Services, officer: boolean): Promise<ConsumeNights> {
  const [nights, logs] = await Promise.all([
    s.store.list<Night>('night'),
    s.store.list<LogsRecord>('logs'),
  ]);
  const logsOf = new Map(logs.map((x) => [x.id, x.value]));
  return {
    nights: [
      ...nights
        .filter((n) => !n.value.lootOnly)
        .map(({ id, value: { title, startTime } }) => ({
          id,
          title,
          startTime,
          own: false,
        })),
      ...logs.flatMap(({ id, value: { own } }) => (own ? [{ id, ...own, own: true }] : [])),
    ]
      .flatMap((night) => {
        const saved = logsOf.get(night.id);
        const reports = saved?.reports.length ?? 0;
        if (officer) return [{ ...night, reports }];
        return saved && reports > 0 ? [{ ...night, id: saved.openId, reports }] : [];
      })
      .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    ready: s.warcraftLogs !== null,
  };
}

/** The night these results belong to, or null for a report on its own. */
async function nightOf(s: Services, id: string, saved: LogsRecord | undefined) {
  return saved?.own ? null : (await getNight(s, id)).value;
}

/** Officers open a night by its own id, and everyone else by the one its results have. */
export async function view(s: Services, id: string, officer: boolean): Promise<ConsumeNight> {
  const nightId = officer
    ? id
    : (await s.store.list<LogsRecord>('logs')).find(
        (x) => x.value.openId === id && x.value.reports.length > 0,
      )?.id;
  if (!nightId) throw new UserError(404, 'There are no results at this link');
  const saved = await s.store.get<LogsRecord>('logs', nightId);
  const night = await nightOf(s, nightId, saved?.value);
  const { title, startTime } = (saved?.value.own ?? night) as Pick<Night, 'title' | 'startTime'>;
  const planned = night ? await plannedSpecs(s, nightId) : {};
  const reports = saved?.value.reports ?? [];
  const found = await Promise.all(reports.map((r) => s.store.get<FoundLog>('found', r.id)));
  const logs = reports.flatMap(({ id: report, readAt, uploading }, i) => {
    const log = found[i]?.value;
    return log ? [{ id: report, readAt, uploading, ...log }] : [];
  });
  const inLogs = new Set(logs.flatMap((log) => log.raiders.map((r) => r.name)));
  return {
    id,
    title,
    startTime,
    own: night === null,
    logs,
    picked: saved?.value.picked ?? {},
    // Only for names in the log, so nobody else's in-game name is given away.
    planned: Object.fromEntries(Object.entries(planned).filter(([name]) => inLogs.has(name))),
    officer: officer
      ? {
          version: saved?.version ?? null,
          links: reports.map((r) => reportLink(r.code)),
        }
      : null,
  };
}

/** What people signed up as, by their full in-game name. */
async function plannedSpecs(s: Services, nightId: string): Promise<Record<string, string>> {
  const [data, characters] = await Promise.all([
    nightView(s, nightId, false),
    s.store.get<CharacterNames>('characters', 'guild'),
  ]);
  const reserves = data.sheets.flatMap((x) => x.reserves);
  const { people } = matchPeople(data.signups, reserves, data.matches);
  return Object.fromEntries(
    people.flatMap((p) => {
      const name = inGameName(p, characters?.value ?? {});
      return name && p.spec ? [[name, p.spec]] : [];
    }),
  );
}

const LogsShape = z.object({
  version: z.string().nullable(),
  links: z.array(z.string().trim().max(300)).max(MAX_REPORTS, `Use up to ${MAX_REPORTS} links`),
  picked: z.record(z.string().max(60), z.string().max(30)),
  /** Reads reports that were already read. */
  again: z.boolean(),
  /** An officer said that a report from another day is right. */
  otherDay: z.boolean(),
});

function codeIn(link: string): string {
  const code = reportCode(link);
  if (code) return code;
  throw new UserError(
    400,
    'Paste the link of a Warcraft Logs report, such as https://forever.warcraftlogs.com/reports/…',
  );
}

function readNow(s: Services, code: string): Promise<ReadReport> {
  if (s.warcraftLogs) return readReport(s.warcraftLogs, code, s.now);
  throw new UserError(409, 'Save a Warcraft Logs key in Azure first. The setup guide says how');
}

/** Saves what was found first, so nothing ever points at something that isn't there. */
async function keep(s: Services, code: string, { log, uploading }: ReadReport) {
  const report = { id: newId(), code, title: log.title, readAt: s.now().toISOString(), uploading };
  await s.store.put<FoundLog>('found', report.id, log, null);
  return report;
}

/** Saves a report that belongs to no raid night here. One that is already saved is only opened. */
export async function saveOwn(s: Job, body: unknown): Promise<ConsumeNight> {
  const code = codeIn(check(z.object({ link: z.string().trim().max(300) }), body).link);
  const saved = (await s.store.list<LogsRecord>('logs')).find(
    ({ value }) => value.own && value.reports.some((r) => r.code === code),
  );
  if (saved) return view(s, saved.id, true);
  const read = await readNow(s, code);
  const own = { title: read.log.title, startTime: read.start };
  const reports = [await keep(s, code, read)];
  const id = newId();
  await s.store.put<LogsRecord>('logs', id, { openId: newId(), own, reports, picked: {} }, null);
  s.did(`saved the consumes of ${own.title} on their own`);
  return view(s, id, true);
}

export async function removeOwn(s: Job, id: string) {
  const own = (await s.store.get<LogsRecord>('logs', id))?.value.own;
  if (!own) throw new UserError(404, 'Those results are already gone');
  await removeLogs(s, id);
  s.did(`removed the consumes of ${own.title}`);
}

/** Saves which reports belong to a night, and reads those it doesn't have yet. */
export async function saveLogs(s: Job, id: string, body: unknown): Promise<SavedLogs> {
  const input = check(LogsShape, body);
  const current = await s.store.get<LogsRecord>('logs', id);
  const night = await nightOf(s, id, current?.value);
  if ((current?.version ?? null) !== input.version) throw new VersionConflict();
  const before = current?.value ?? { openId: newId(), reports: [], picked: {} };

  // A report on its own stays the same report. Another one is saved beside it.
  const codes = new Set(
    night ? input.links.filter(Boolean).map(codeIn) : before.reports.map((r) => r.code),
  );
  const known = new Map(before.reports.map((r) => [r.code, r]));
  const wanted = [...codes].filter((code) => input.again || !known.has(code));
  const found = await Promise.all(wanted.map((code) => readNow(s, code)));
  const read = new Map(wanted.map((code, i) => [code, found[i] as ReadReport]));

  const start = night ? new Date(night.startTime).getTime() : 0;
  const elsewhere = [...read]
    .filter(([code]) => night && !known.has(code))
    .filter(([, r]) => Math.abs(new Date(r.start).getTime() - start) > SAME_EVENING_MS)
    .map(([code, r]) => ({ title: r.log.title, at: r.start, link: reportLink(code) }));
  if (elsewhere.length > 0 && !input.otherDay) return { otherDay: elsewhere };

  const reports: LogsRecord['reports'] = [];
  for (const code of codes) {
    const fresh = read.get(code);
    const old = known.get(code);
    if (!fresh) {
      if (old) reports.push(old);
      continue;
    }
    reports.push(await keep(s, code, fresh));
  }
  const raiders = await classesIn(s, reports, read);
  const picked = Object.fromEntries(
    Object.entries(input.picked).flatMap(([name, spec]) => {
      const right = specNamed(raiders.get(name) ?? '', spec);
      return right ? [[name, right]] : [];
    }),
  );
  try {
    await s.store.put<LogsRecord>('logs', id, { ...before, reports, picked }, input.version);
  } catch (error) {
    await removeFound(
      s,
      reports.filter((r) => !before.reports.includes(r)),
    );
    throw error;
  }
  await removeFound(
    s,
    before.reports.filter((r) => !reports.includes(r)),
  );

  // Without the link, because an unlisted report is only for those who have it.
  const count = (n: number) => (n === 1 ? 'a Warcraft Logs report' : `${n} Warcraft Logs reports`);
  const added = [...read.keys()].filter((code) => !known.has(code)).length;
  const removed = before.reports.filter((r) => !codes.has(r.code)).length;
  const changes = [
    added > 0 ? `added ${count(added)}` : '',
    removed > 0 ? `removed ${count(removed)}` : '',
    read.size > added ? `read ${count(read.size - added)} again` : '',
    ...Object.entries(picked)
      .filter(([name, spec]) => before.picked[name] !== spec)
      .map(([name, spec]) => `set ${name} to ${spec} for consumes`),
    ...Object.keys(before.picked)
      .filter((name) => !picked[name])
      .map((name) => `let the log decide the spec of ${name} for consumes`),
  ].filter(Boolean);
  if (changes.length > 0) {
    const about = before.own ? ` in the consumes of ${before.own.title}` : '';
    s.did(`${changes.join('; ')}${about}`, night ?? undefined);
  }
  return { night: await view(s, id, true) };
}

/** Everyone's class, by the name in the logs. */
async function classesIn(
  s: Services,
  reports: LogsRecord['reports'],
  read: Map<string, ReadReport>,
): Promise<Map<string, string>> {
  const logs = await Promise.all(
    reports.map(
      async (r) => read.get(r.code)?.log ?? (await s.store.get<FoundLog>('found', r.id))?.value,
    ),
  );
  return new Map(logs.flatMap((log) => (log?.raiders ?? []).map((r) => [r.name, r.className])));
}

async function removeFound(s: Services, reports: LogsRecord['reports']) {
  await Promise.all(reports.map((r) => s.store.remove('found', r.id)));
}

/** For a night that is deleted. */
export async function removeLogs(s: Services, id: string) {
  const saved = await s.store.get<LogsRecord>('logs', id);
  if (!saved) return;
  await s.store.remove('logs', id);
  await removeFound(s, saved.value.reports);
}
