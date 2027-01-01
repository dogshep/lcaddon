import {
  type AttendancePlayer,
  type AttendanceView,
  attendancePercent,
  easternDate,
  RAID_TYPES,
  shortDate,
} from '@raid/shared';
import { Fragment, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import {
  type Excuse,
  Mark,
  Reasons,
  type Sort,
  SortTitle,
  Unfinished,
} from './AttendanceParts.tsx';

const WEEKS = 8;

type Row = AttendancePlayer & { percent: number | null };

const shortName = (typeId: string) => RAID_TYPES.find((t) => t.id === typeId)?.short ?? typeId;

/** Month and day, as in 12/29. */
const monthDay = (iso: string) => easternDate(iso).slice(5).split('-').map(Number).join('/');

/** One row per person and one column per night, newest first, like Warcraft Logs. */
export function AttendanceTable() {
  const [view, setView] = useState<AttendanceView | null>(null);
  const [error, setError] = useState('');
  const [all, setAll] = useState(false);
  const [raid, setRaid] = useState('');
  const [find, setFind] = useState('');
  const [sort, setSort] = useState<Sort<'name' | 'percent'>>({ by: 'name', down: false });
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Goes up after a change, to read the table again. */
  const [changes, setChanges] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `changes` only says when to read again.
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
  }, [raid, changes]);

  const excuse: Excuse = async (night, person, reason) => {
    setBusy(true);
    setError('');
    try {
      const excused = reason !== null;
      await api('PUT', `nights/${night}/excuses`, { person, excused, reason: reason ?? undefined });
      setChanges((n) => n + 1);
      return true;
    } catch (problem) {
      setError(messageOf(problem));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const since = new Date(Date.now() - WEEKS * 7 * 24 * 3_600_000).toISOString();
  const inRange = (n: { startTime: string }) => all || n.startTime >= since;
  const nights = (view?.nights ?? []).filter(inRange);
  const wanted = find.trim().toLowerCase();
  const everyone = (view?.players ?? [])
    .filter((p) => nights.some((n) => p.nights[n.id]))
    .map((p): Row => ({ ...p, percent: attendancePercent(p, nights) }));
  const shown = everyone
    .filter((p) => `${p.name}\n${p.className ?? ''}`.toLowerCase().includes(wanted))
    .sort((a, b) => {
      const by =
        sort.by === 'name' ? a.name.localeCompare(b.name) : (a.percent ?? -1) - (b.percent ?? -1);
      return (sort.down ? -by : by) || a.name.localeCompare(b.name);
    });
  const title = { sort, onSort: setSort };

  return (
    <>
      <p className="muted">
        From finished nights. Only officers can see this. Green raided, gold <b>B</b> benched, red{' '}
        <b>A</b> absent, grey <b>E</b> excused. Att. % is the 20-player nights here they raided or
        were benched. Missing a 10 or 40-player raid never counts against anyone.
      </p>
      <Unfinished nights={(view?.unfinished ?? []).filter(inRange)} />
      <div className="raid-form">
        <label>
          Find
          <input
            type="search"
            placeholder="A name or class"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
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
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!view && !error && <p className="muted">Loading…</p>}
      {view && nights.length === 0 && (
        <p>
          No finished nights here yet. A night counts once an officer opens it and selects Finish
          night.
        </p>
      )}
      {everyone.length > 0 && (
        <p className="muted" role="status">
          {shown.length === everyone.length
            ? `${everyone.length} people. Select a name to see why.`
            : `${shown.length} of ${everyone.length} people.`}
        </p>
      )}
      {shown.length > 0 && (
        <div className="roll-scroll">
          <table>
            <thead>
              <tr>
                <SortTitle by="name" text {...title}>
                  Name
                </SortTitle>
                <SortTitle by="percent" {...title}>
                  Att. %
                </SortTitle>
                {nights.map((n) => (
                  <th key={n.id} scope="col" className="night">
                    <a href={`/night/${n.id}`} title={`${n.title}, ${shortDate(n.startTime)}`}>
                      <span>{n.raidTypes.map(shortName).join(' + ')}</span>
                      <span>{monthDay(n.startTime)}</span>
                    </a>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <Fragment key={p.id}>
                  <tr>
                    <th scope="row" className={p.className?.toLowerCase() ?? 'unknown'}>
                      <button
                        type="button"
                        className="link name"
                        aria-expanded={open === p.id}
                        onClick={() => setOpen(open === p.id ? null : p.id)}
                      >
                        {p.name}
                      </button>
                    </th>
                    <td className="percent">{p.percent === null ? '–' : `${p.percent}%`}</td>
                    {nights.map((n) => (
                      <td
                        key={n.id}
                        className={`night ${p.nights[n.id]?.result ?? ''}`}
                        title={p.nights[n.id]?.why}
                      >
                        <Mark result={p.nights[n.id]?.result} />
                      </td>
                    ))}
                  </tr>
                  {open === p.id && (
                    <Reasons
                      player={p}
                      nights={nights}
                      columns={nights.length + 2}
                      busy={busy}
                      onExcuse={excuse}
                    />
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
