import {
  type AttendancePlayer,
  type AttendanceView,
  type Attended,
  RAID_TYPES,
  shortDate,
} from '@raid/shared';
import { Fragment, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { raidDate } from '../format.ts';

const WEEKS = 8;
/** Nights with a column of their own. Selecting a name lists the rest. */
const COLUMNS = 8;
/** With so few nights, seeing someone once doesn't mean much. */
const FEW = 2;

const RESULTS: Record<Attended, { word: string; mark: string }> = {
  raided: { word: 'Raided', mark: '✓' },
  benched: { word: 'Benched', mark: 'B' },
  absent: { word: 'Absent', mark: 'A' },
};
const KINDS = Object.keys(RESULTS) as Attended[];

type SortBy = 'name' | Attended;
type Row = AttendancePlayer & { counts: Record<Attended, number>; seen: number };

function Mark({ result }: { result: Attended | undefined }) {
  if (!result) {
    return (
      <span className="attended">
        <span aria-hidden="true">–</span>
        <span className="hidden">Not counted</span>
      </span>
    );
  }
  const { word, mark } = RESULTS[result];
  return (
    <span className={`attended ${result}`}>
      <span className="mark" aria-hidden="true">
        {mark}
      </span>
      <span className="word">{word}</span>
    </span>
  );
}

export function AttendancePage() {
  const [view, setView] = useState<AttendanceView | null>(null);
  const [error, setError] = useState('');
  const [all, setAll] = useState(false);
  const [raid, setRaid] = useState('');
  const [once, setOnce] = useState(false);
  const [sort, setSort] = useState<{ by: SortBy; down: boolean }>({ by: 'name', down: false });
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

  const title = (by: SortBy, text: string) => {
    const on = sort.by === by;
    return (
      <th scope="col" aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined}>
        <button
          type="button"
          className={on ? 'sort on' : 'sort'}
          onClick={() => setSort({ by, down: on ? !sort.down : by !== 'name' })}
        >
          {text}
          {on && <span aria-hidden="true">{sort.down ? ' ▼' : ' ▲'}</span>}
        </button>
      </th>
    );
  };

  return (
    <main className="attendance">
      <header className="top">
        <h1>Attendance</h1>
        <a href="/raids">All raid nights</a>
      </header>
      <p className="muted">
        Who raided, sat out or was absent, from finished nights. Only officers can see this.
      </p>
      {unfinished.length > 0 && (
        <div>
          <p className="warn">
            {unfinished.length === 1 ? 'This night isn’t' : 'These nights aren’t'} finished, so{' '}
            {unfinished.length === 1 ? 'it isn’t' : 'they aren’t'} counted yet:
          </p>
          <ul>
            {unfinished.map((n) => (
              <li key={n.id}>
                <a href={`/night/${n.id}`}>
                  {n.title}, {raidDate(n.startTime)}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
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
                {title('name', 'Name')}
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
                  <Fragment key={kind}>{title(kind, RESULTS[kind].word)}</Fragment>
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
                    <tr className="reasons">
                      <td colSpan={columns.length + 4}>
                        <ul>
                          {nights
                            .filter((n) => p.nights[n.id])
                            .map((n) => (
                              <li key={n.id} className="reason">
                                <a href={`/night/${n.id}`}>{shortDate(n.startTime)}</a>
                                <span>{p.nights[n.id]?.why}</span>
                              </li>
                            ))}
                        </ul>
                      </td>
                    </tr>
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
    </main>
  );
}
