import {
  type AttendancePlayer,
  type AttendanceView,
  type Attended,
  easternDate,
  shortDate,
} from '@raid/shared';
import { Fragment, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { KINDS, RESULTS, Reasons, type Sort, SortTitle, Unfinished } from './AttendanceParts.tsx';

type SortBy = 'name' | 'class' | 'last' | Attended;
type Row = AttendancePlayer & { counts: Record<Attended, number>; last: string };

function compare(a: Row, b: Row, by: SortBy): number {
  if (by === 'name') return a.name.localeCompare(b.name);
  if (by === 'class') return (a.className ?? '').localeCompare(b.className ?? '');
  if (by === 'last') return a.last.localeCompare(b.last);
  return a.counts[by] - b.counts[by];
}

/** The year only shows when it isn't this one. */
function lastDate(iso: string) {
  const year = easternDate(iso).slice(0, 4);
  const now = easternDate(new Date().toISOString()).slice(0, 4);
  return year === now ? shortDate(iso) : `${shortDate(iso)}, ${year}`;
}

/** Everyone who raided with the guild at least once, on any night. */
export function AttendanceEveryone() {
  const [view, setView] = useState<AttendanceView | null>(null);
  const [error, setError] = useState('');
  const [find, setFind] = useState('');
  const [sort, setSort] = useState<Sort<SortBy>>({ by: 'name', down: false });
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    api<AttendanceView>('GET', 'attendance').then(setView, (e) => setError(messageOf(e)));
  }, []);

  const nights = view?.nights ?? [];
  const everyone = (view?.players ?? []).flatMap((p): Row[] => {
    const last = nights.find((n) => p.nights[n.id]?.result === 'raided');
    if (!last) return [];
    const counts = { raided: 0, benched: 0, absent: 0 };
    for (const { result } of Object.values(p.nights)) counts[result]++;
    return [{ ...p, counts, last: last.startTime }];
  });
  const wanted = find.trim().toLowerCase();
  const shown = everyone
    .filter((p) => `${p.name}\n${p.className ?? ''}`.toLowerCase().includes(wanted))
    .sort((a, b) => (sort.down ? -1 : 1) * compare(a, b, sort.by) || a.name.localeCompare(b.name));
  const title = { sort, onSort: setSort };

  return (
    <>
      <p className="muted">
        Everyone who has raided with us, from finished nights. Only officers can see this.
      </p>
      <Unfinished nights={view?.unfinished ?? []} />
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!view && !error && <p className="muted">Loading…</p>}
      {view && everyone.length === 0 && (
        <p>Nobody here yet. People show once an officer selects Finish night.</p>
      )}
      {everyone.length > 0 && (
        <>
          <label className="page-find">
            Find
            <input
              type="search"
              placeholder="A name or class"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </label>
          <p className="muted page-find" role="status">
            {shown.length === everyone.length
              ? `${everyone.length} in all.`
              : `${shown.length} of ${everyone.length}.`}
          </p>
        </>
      )}
      {shown.length > 0 && (
        <table>
          <thead>
            <tr>
              <SortTitle by="name" text {...title}>
                Name
              </SortTitle>
              <SortTitle by="class" text {...title}>
                Class
              </SortTitle>
              {KINDS.map((kind) => (
                <SortTitle key={kind} by={kind} {...title}>
                  {RESULTS[kind].word}
                </SortTitle>
              ))}
              <SortTitle by="last" {...title}>
                Last raided
              </SortTitle>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <Fragment key={p.id}>
                <tr>
                  <th scope="row">
                    <button
                      type="button"
                      className={`link name ${p.className?.toLowerCase() ?? 'unknown'}`}
                      aria-expanded={open === p.id}
                      onClick={() => setOpen(open === p.id ? null : p.id)}
                    >
                      {p.name}
                    </button>
                  </th>
                  <td className="count">{p.className ?? 'Unknown'}</td>
                  {KINDS.map((kind) => (
                    <td key={kind} className="count">
                      {p.counts[kind]}
                      <span className="unit"> {RESULTS[kind].word.toLowerCase()}</span>
                    </td>
                  ))}
                  <td className="count">
                    <span className="unit">last </span>
                    {lastDate(p.last)}
                  </td>
                </tr>
                {open === p.id && <Reasons player={p} nights={nights} columns={6} />}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
