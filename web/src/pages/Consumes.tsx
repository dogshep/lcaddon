import {
  type ConsumeNight,
  type ConsumeNights,
  checkConsumes,
  type FoundLog,
  type SavedLogs,
} from '@raid/shared';
import { useCallback, useEffect, useState } from 'react';
import { api, messageOf, officerKey } from '../api.ts';
import { ago, plural, raidDate } from '../format.ts';
import { CombatLogFile } from '../parts/ConsumeFile.tsx';
import { ConsumeLinks, type LogChange } from '../parts/ConsumeLinks.tsx';
import { ConsumeMana } from '../parts/ConsumeMana.tsx';
import { OtherReport, OwnReport } from '../parts/ConsumeOwn.tsx';
import { ConsumeGaps, ConsumeTable } from '../parts/ConsumeResults.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';

/** The newest night with results, or else the newest that has begun, which needs a report. */
function firstNight({ nights }: ConsumeNights): string {
  const begun = nights.filter((n) => n.startTime <= new Date().toISOString());
  return (nights.find((n) => n.reports > 0) ?? begun[0] ?? nights[0])?.id ?? '';
}

export function ConsumesPage() {
  const [list, setList] = useState<ConsumeNights | null>(null);
  const [id, setId] = useState('');
  const [night, setNight] = useState<ConsumeNight | null>(null);
  const [wipes, setWipes] = useState(false);
  const [error, setError] = useState('');

  /** Without a night to show, the one worth seeing first. */
  const load = useCallback(async (show?: string) => {
    try {
      const found = await api<ConsumeNights>('GET', 'consumes');
      setList(found);
      setId(show ?? firstNight(found));
    } catch (problem) {
      setError(messageOf(problem));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!id) return;
    let current = true;
    setNight(null);
    setError('');
    api<ConsumeNight>('GET', `consumes/${id}`).then(
      (found) => current && setNight(found),
      (problem) => current && setError(messageOf(problem)),
    );
    return () => {
      current = false;
    };
  }, [id]);

  const save = useCallback(
    async (change: LogChange): Promise<SavedLogs | null> => {
      if (!night?.officer) return null;
      setError('');
      try {
        const saved = await api<SavedLogs>('PUT', `consumes/${night.id}`, {
          version: night.officer.version,
          links: night.officer.links,
          picked: night.picked,
          again: false,
          otherDay: false,
          ...change,
        });
        if ('night' in saved) setNight(saved.night);
        return saved;
      } catch (problem) {
        setError(messageOf(problem));
        return null;
      }
    },
    [night],
  );

  /** Saves each report without a raid night, and shows the last one. */
  const saveOwn = useCallback(
    async (reports: ({ link: string } | { file: FoundLog })[]): Promise<boolean> => {
      setError('');
      try {
        let show: string | undefined;
        for (const report of reports) {
          show = (await api<ConsumeNight>('POST', 'consumes', report)).id;
        }
        await load(show);
        return true;
      } catch (problem) {
        setError(messageOf(problem));
        return false;
      }
    },
    [load],
  );

  const removeOwn = async () => {
    if (!night) return;
    setError('');
    try {
      await api('DELETE', `consumes/${night.id}`);
      setNight(null);
      await load();
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const moveOwn = async (nightId: string) => {
    if (!night) return;
    setError('');
    try {
      await api('POST', `consumes/${night.id}/move`, { nightId });
      setNight(null);
      await load(nightId);
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const report = night && night.logs.length > 0 ? checkConsumes(night, wipes) : null;
  const read = night?.logs.map((log) => log.readAt).sort()[0];
  return (
    <main className="tools attendance consumes">
      <ToolsHeader title="Consumes" />
      <p className="muted">
        Who had which consumes on each boss of a past raid, compared with Wowhead’s list for their
        spec.
      </p>
      {list && list.nights.length > 0 && (
        <div className="raid-form">
          <label>
            Raid
            <select value={id} onChange={(e) => setId(e.target.value)}>
              {list.nights.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}, {raidDate(n.startTime)}
                  {n.from && ` (${n.from})`}
                  {officerKey() && n.reports === 0 && n.id !== night?.id && ' (no log)'}
                </option>
              ))}
            </select>
          </label>
          {report && report.wipes > 0 && (
            <label className="check">
              <input type="checkbox" checked={wipes} onChange={(e) => setWipes(e.target.checked)} />
              Include {plural(report.wipes, 'wipe')}
            </label>
          )}
        </div>
      )}
      {list?.nights.length === 0 && (
        <p>
          {officerKey()
            ? 'There are no raid nights yet.'
            : 'No results yet. They show here after an officer adds a raid’s log.'}
        </p>
      )}
      {officerKey() && list && (
        <>
          <OtherReport onSave={(link) => saveOwn([{ link }])} />
          <CombatLogFile
            night={night?.own ? null : night}
            onSave={async (file) => (await save({ file, otherDay: true })) !== null}
            onOwn={(file) => saveOwn([{ file }])}
            onDrop={async (drop) => {
              await save({ drop });
            }}
          />
        </>
      )}
      {night?.officer &&
        (night.own ? (
          <OwnReport
            key={night.id}
            night={night}
            nights={list?.nights.filter((n) => !n.own) ?? []}
            onSave={save}
            onMove={moveOwn}
            onRemove={removeOwn}
          />
        ) : (
          <ConsumeLinks
            key={night.id}
            night={night}
            ready={list?.ready ?? true}
            onSave={save}
            onOwn={(links) => saveOwn(links.map((link) => ({ link })))}
          />
        ))}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!error && (!list || (id && !night)) && <p className="muted">Loading…</p>}
      {night && report && (
        <>
          <p className="muted">
            {plural(report.bosses, 'boss killed', 'bosses killed')}. Read{' '}
            {ago(read ?? '', Date.now())}
            {night.logs.some((log) => log.uploading) && ', while the raid was still being logged'}
            {night.logs.every((log) => log.file) && ', from a combat log file'}
            {night.logs.some((log) => log.file) &&
              !night.logs.every((log) => log.file) &&
              ', partly from a combat log file'}
            .
          </p>
          {night.reportLinks?.map((link, i) => (
            <p key={link}>
              <a href={link} target="_blank" rel="noreferrer">
                Open report{(night.reportLinks?.length ?? 0) > 1 && ` ${i + 1}`} on Warcraft Logs
              </a>
            </p>
          ))}
          <ConsumeGaps report={report} wipes={wipes} />
          <ConsumeMana report={report} officer={night.officer !== null} />
          <ConsumeTable report={report} night={night} onSave={save} />
        </>
      )}
    </main>
  );
}
