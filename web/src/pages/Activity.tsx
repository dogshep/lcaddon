import type { ActivityView, NightSummary, OfficersView, Who } from '@raid/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { raidDate, raidTime } from '../format.ts';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';

const ALWAYS: Who[] = [
  { id: 'schedule', name: 'Weekly schedule' },
  { id: 'shared', name: 'Shared link' },
];

export function ActivityPage() {
  const [officer, setOfficer] = useState('');
  const [night, setNight] = useState(() => new URLSearchParams(location.search).get('night') ?? '');
  const [view, setView] = useState<ActivityView | null>(null);
  const [people, setPeople] = useState<Who[]>(ALWAYS);
  const [nights, setNights] = useState<{ id: string; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Counts requests, so a slow answer to an earlier filter is ignored. */
  const latest = useRef(0);

  /** Adds people and nights that are not in the lists, such as removed officers. */
  const remember = useCallback((entries: ActivityView['entries']) => {
    const merge = <T extends { id: string }>(old: T[], more: T[]) => [
      ...new Map([...more, ...old].map((x) => [x.id, x])).values(),
    ];
    setPeople((old) =>
      merge(
        old,
        entries.map((e) => e.who),
      ),
    );
    setNights((old) =>
      merge(
        old,
        entries.flatMap((e) => (e.night ? [e.night] : [])),
      ),
    );
  }, []);

  const load = useCallback(
    async (after: string | null) => {
      latest.current++;
      const request = latest.current;
      setBusy(true);
      setError('');
      try {
        const query = new URLSearchParams({
          ...(officer && { officer }),
          ...(night && { night }),
          ...(after && { after }),
        });
        const next = await api<ActivityView>('GET', `activity?${query}`);
        if (request !== latest.current) return;
        remember(next.entries);
        setView((old) => ({
          entries: [...(after && old ? old.entries : []), ...next.entries],
          after: next.after,
        }));
      } catch (problem) {
        if (request === latest.current) setError(messageOf(problem));
      } finally {
        if (request === latest.current) setBusy(false);
      }
    },
    [officer, night, remember],
  );

  useEffect(() => {
    load(null);
  }, [load]);
  useEffect(() => {
    // The filters still work with what the entries themselves name.
    api<OfficersView>('GET', 'officers').then(
      (x) =>
        setPeople((old) => [
          ...x.officers,
          ...old.filter((p) => !x.officers.some((o) => o.id === p.id)),
        ]),
      () => {},
    );
    api<NightSummary[]>('GET', 'nights').then(
      (x) => setNights((old) => [...x, ...old.filter((n) => !x.some((o) => o.id === n.id))]),
      () => {},
    );
  }, []);

  const days = new Map<string, ActivityView['entries']>();
  for (const entry of view?.entries ?? []) {
    const day = raidDate(entry.at);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }

  return (
    <main className="tools narrow">
      <ToolsHeader title="Activity" />
      <p className="muted">
        What officers changed and when private links were used, newest first. Entries are kept for
        12 months, and only officers can see them.
      </p>
      <div className="raid-form">
        <label>
          Who
          <select value={officer} onChange={(e) => setOfficer(e.target.value)}>
            <option value="">Everyone</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Raid night
          <select value={night} onChange={(e) => setNight(e.target.value)}>
            <option value="">All changes</option>
            {nights.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!view && !error && <p className="muted">Loading…</p>}
      {view?.entries.length === 0 && !view.after && <p>Nothing has been changed yet.</p>}
      {[...days].map(([day, entries]) => (
        <section key={day}>
          <h2>{day}</h2>
          <ul className="nights">
            {entries.map((e) => (
              <li key={e.id}>
                <span className="entry">
                  <strong>{e.who.name}</strong> {e.text}
                </span>
                <span className="muted">
                  {raidTime(e.at)}
                  {e.night && (
                    <>
                      , <a href={`/night/${e.night.id}`}>{e.night.title}</a>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {view?.after && (
        <button type="button" className="start" disabled={busy} onClick={() => load(view.after)}>
          {busy ? 'Loading…' : 'Show older changes'}
        </button>
      )}
    </main>
  );
}
