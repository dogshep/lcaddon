import { type ConsumeNight, type ConsumeNights, checkConsumes, type SavedLogs } from '@raid/shared';
import { useCallback, useEffect, useState } from 'react';
import { api, messageOf, officerKey } from '../api.ts';
import { ago, plural, raidDate } from '../format.ts';
import { ConsumeLinks, type LogChange } from '../parts/ConsumeLinks.tsx';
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
    async (links: string[]): Promise<boolean> => {
      setError('');
      try {
        let show: string | undefined;
        for (const link of links) show = (await api<ConsumeNight>('POST', 'consumes', { link })).id;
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

  const report = night && night.logs.length > 0 ? checkConsumes(night, wipes) : null;
  const read = night?.logs.map((log) => log.readAt).sort()[0];
  return (
    <main className="tools attendance consumes">
      <ToolsHeader title="Consumes" />
      <p className="muted">
        Who had which consumes on each boss, compared with Wowhead’s list for their spec.
      </p>
      {list && list.nights.length > 0 && (
        <div className="raid-form">
          <label>
            Raid
            <select value={id} onChange={(e) => setId(e.target.value)}>
              {list.nights.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}, {raidDate(n.startTime)}
                  {officerKey() && n.reports === 0 && n.id !== night?.id && ' (no report)'}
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
            : 'No results yet. They show here after an officer adds a raid’s Warcraft Logs report.'}
        </p>
      )}
      {officerKey() && list && <OtherReport onSave={saveOwn} />}
      {night?.officer &&
        (night.own ? (
          <OwnReport key={night.id} night={night} onSave={save} onRemove={removeOwn} />
        ) : (
          <ConsumeLinks
            key={night.id}
            night={night}
            ready={list?.ready ?? true}
            onSave={save}
            onOwn={saveOwn}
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
            {night.logs.some((log) => log.uploading) && ', while the raid was still being logged'}.
          </p>
          <ConsumeGaps report={report} wipes={wipes} />
          <ConsumeTable report={report} night={night} onSave={save} />
        </>
      )}
    </main>
  );
}
