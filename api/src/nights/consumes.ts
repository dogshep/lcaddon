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

/** A night's reports. What was found in each one is a record of its own, because it is long. */
interface LogsRecord {
  /** Raiders open the results by this, so they never get the link to the night's page. */
  openId: string;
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
    nights: nights
      .flatMap(({ id, value: { title, startTime } }) => {
        const saved = logsOf.get(id);
        const reports = saved?.reports.length ?? 0;
        if (officer) return [{ id, title, startTime, reports }];
        return saved && reports > 0 ? [{ id: saved.openId, title, startTime, reports }] : [];
      })
      .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    ready: s.warcraftLogs !== null,
  };
}

/** Officers open a night by its own id, and everyone else by the one its results have. */
export async function view(s: Services, id: string, officer: boolean): Promise<ConsumeNight> {
  const nightId = officer
    ? id
    : (await s.store.list<LogsRecord>('logs')).find(
        (x) => x.value.openId === id && x.value.reports.length > 0,
      )?.id;
  if (!nightId) throw new UserError(404, 'There are no results at this link');
  const [{ value: night }, saved, planned] = await Promise.all([
    getNight(s, nightId),
    s.store.get<LogsRecord>('logs', nightId),
    plannedSpecs(s, nightId),
  ]);
  const reports = saved?.value.reports ?? [];
  const found = await Promise.all(reports.map((r) => s.store.get<FoundLog>('found', r.id)));
  const logs = reports.flatMap(({ id: report, readAt, uploading }, i) => {
    const log = found[i]?.value;
    return log ? [{ id: report, readAt, uploading, ...log }] : [];
  });
  const inLogs = new Set(logs.flatMap((log) => log.raiders.map((r) => r.name)));
  return {
    id,
    title: night.title,
    startTime: night.startTime,
    logs,
    picked: saved?.value.picked ?? {},
    // Only for names in the log, so nobody else's in-game name is given away.
    planned: Object.fromEntries(Object.entries(planned).filter(([name]) => inLogs.has(name))),
    officer: officer
      ? {
          nightId,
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

/** Saves which reports belong to a night, and reads those it doesn't have yet. */
export async function saveLogs(s: Job, id: string, body: unknown): Promise<SavedLogs> {
  const input = check(LogsShape, body);
  const { value: night } = await getNight(s, id);
  const current = await s.store.get<LogsRecord>('logs', id);
  if ((current?.version ?? null) !== input.version) throw new VersionConflict();
  const before = current?.value ?? { openId: newId(), reports: [], picked: {} };

  const codes = new Set(
    input.links.filter(Boolean).map((link) => {
      const code = reportCode(link);
      if (code) return code;
      throw new UserError(
        400,
        'Paste the link of a Warcraft Logs report, such as https://forever.warcraftlogs.com/reports/…',
      );
    }),
  );
  const known = new Map(before.reports.map((r) => [r.code, r]));
  const wanted = [...codes].filter((code) => input.again || !known.has(code));
  const call = s.warcraftLogs;
  if (wanted.length > 0 && !call) {
    throw new UserError(409, 'Save a Warcraft Logs key in Azure first. The setup guide says how');
  }
  const read = new Map<string, ReadReport>();
  if (call) {
    const found = await Promise.all(wanted.map((code) => readReport(call, code, s.now)));
    for (const [i, code] of wanted.entries()) read.set(code, found[i] as ReadReport);
  }

  const start = new Date(night.startTime).getTime();
  const elsewhere = [...read]
    .filter(([code]) => !known.has(code))
    .filter(([, r]) => Math.abs(new Date(r.start).getTime() - start) > SAME_EVENING_MS)
    .map(([, r]) => ({ title: r.log.title, at: r.start }));
  if (elsewhere.length > 0 && !input.otherDay) return { otherDay: elsewhere };

  const reports: LogsRecord['reports'] = [];
  for (const code of codes) {
    const fresh = read.get(code);
    const old = known.get(code);
    if (!fresh) {
      if (old) reports.push(old);
      continue;
    }
    const { log, uploading } = fresh;
    const report = {
      id: newId(),
      code,
      title: log.title,
      readAt: s.now().toISOString(),
      uploading,
    };
    // Saved first, so the night never points at something that isn't there.
    await s.store.put<FoundLog>('found', report.id, log, null);
    reports.push(report);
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
  if (changes.length > 0) s.did(changes.join('; '), night);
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
