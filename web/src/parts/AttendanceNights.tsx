import {
  type AttendancePlayer,
  type AttendanceView,
  type Attended,
  RAID_TYPES,
  shortDate,
} from '@raid/shared';
import { Fragment, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import {
  KINDS,
  Mark,
  RESULTS,
  Reasons,
  type Sort,
  SortTitle,
  Unfinished,
} from './AttendanceParts.tsx';

const WEEKS = 8;
/** Nights with a column of their own. Selecting a name lists the rest. */
const COLUMNS = 8;
/** With so few nights, seeing someone once doesn't mean much. */
const FEW = 2;

type SortBy = 'name' | Attended;
type Row = AttendancePlayer & { counts: Record<Attended, number>; seen: number };

/** One column per night, for the newest nights. */
export function AttendanceNights() {
  const [view, setView] = useState<AttendanceView | null>(null);
  const [error, setError] = useState('');
  const [all, setAll] = useState(false);
  const [raid, setRaid] = useState('');
  const [once, setOnce] = useState(false);
  const [sort, setSort] = useState<Sort<SortBy>>({ by: 'name', down: false });
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setError('');
    api<AttendanceView>('GET', `attendance${raid ? `?raid=${raid}` : ''}`).then(
      (found) => current && setView(found),
      (problem) => current && setError(messageOf(problem)),
    );
    return () => {
      current = false;
    };
  }, [raid]);

  const since = new Date(Date.now() - WEEKS * 7 * 24 * 3_600_000).toISOString();
  const inRange = (n: { startTime: string }) => all || n.startTime >= since;
  const nights = (view?.nights ?? []).filter(inRange);
  const unfinished = (view?.unfinished ?? []).filter(inRange);
  const columns = nights.slice(0, COLUMNS).reverse();
  const rows = (view?.players ?? []).map((p): Row => {
    const results = nights.flatMap((n) => p.nights[n.id]?.result ?? []);
    const count = (kind: Attended) => results.filter((r) => r === kind).length;
    const counts = { raided: count('raided'), benched: count('benched'), absent: count('absent') };
    return { ...p, counts, seen: results.length };
  });
  const seen = rows.filter((r) => r.seen > 0);
  const few = nights.length <= FEW;
  const shown = seen
    .filter((r) => few || once || r.seen > 1)
    .sort((a, b) => {
      const names = a.name.localeCompare(b.name);
      if (sort.by === 'name') return sort.down ? -names : names;
      const more = b.counts[sort.by] - a.counts[sort.by];
      return (sort.down ? more : -more) || names;
    });

  return (
    <>
      <p className="muted">
        Who raided, sat out or was absent, from finished nights. Only officers can see this.
      </p>
      <Unfinished nights={unfinished} />
      <div className="raid-form">
        <label>
          Nights
          <select value={all ? 'all' : ''} onChange={(e) => setAll(e.target.value === 'all')}>
            <option value="">Last {WEEKS} weeks</option>
            <option value="all">All nights</option>
          </select>
        </label>
        <label>
          Raid
          <select value={raid} onChange={(e) => setRaid(e.target.value)}>
            <option value="">All raids</option>
            {RAID_TYPES.filter((t) => view?.raidTypes.includes(t.id)).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {!few && (
          <label className="check">
            <input type="checkbox" checked={once} onChange={(e) => setOnce(e.target.checked)} />
            Show people seen once
          </label>
        )}
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!view && !error && <p className="muted">Loading…</p>}
      {view && nights.length === 0 && (
        <p>No finished nights here yet. A night counts once an officer selects Finish night.</p>
      )}
      {shown.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <SortTitle by="name" text sort={sort} onSort={setSort}>
                  Name
                </SortTitle>
                {columns.map((n) => {
                  const [weekday, ...date] = shortDate(n.startTime).split(' ');
                  return (
                    <th key={n.id} scope="col" className="night">
                      <a href={`/night/${n.id}`} title={n.title}>
                        {weekday} <span>{date.join(' ')}</span>
                      </a>
                    </th>
                  );
                })}
                {KINDS.map((kind) => (
                  <SortTitle key={kind} by={kind} sort={sort} onSort={setSort}>
                    {RESULTS[kind].word}
                  </SortTitle>
                ))}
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
                    {columns.map((n) => (
                      <td key={n.id} className="night" title={p.nights[n.id]?.why}>
                        <Mark result={p.nights[n.id]?.result} />
                      </td>
                    ))}
                    {KINDS.map((kind) => (
                      <td key={kind} className="count">
                        {p.counts[kind]}
                        <span className="unit"> {RESULTS[kind].word.toLowerCase()}</span>
                      </td>
                    ))}
                  </tr>
                  {open === p.id && (
                    <Reasons player={p} nights={nights} columns={columns.length + 4} />
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
          <p className="muted">
            {nights.length > COLUMNS && `The newest ${COLUMNS} nights have a column. `}
            Select a name to see why. A dash means they didn’t sign up or only said maybe, or the
            planner can’t know. It isn’t counted.
          </p>
        </>
      )}
      {view && nights.length > 0 && shown.length === 0 && (
        <p className="muted">Everyone here was seen only once.</p>
      )}
    </>
  );
}
