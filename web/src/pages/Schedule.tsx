import {
  type DateState,
  easternTime,
  RAID_TYPES,
  type ScheduledDate,
  type ScheduleView,
  WEEKDAYS,
  type WeeklyRaid,
} from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { ago, plural, raidDate, raidTime } from '../format.ts';
import { PingForm } from '../parts/PingForm.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';
import { newWeekly, WeeklyForm } from '../parts/WeeklyForm.tsx';

const TUESDAY = 2;
const THURSDAY = 4;

/** Any date works, because these times are always Eastern. */
const clock = (time: string) => raidTime(easternTime('2027-01-05', time));

const STATES: Record<DateState, string> = {
  planned: 'Planned',
  due: 'Posts within the hour',
  waiting: 'Waiting',
  posting: 'Posting now',
  posted: 'Posted',
  unsure: 'Not sure it was posted. The next check looks for it',
  failed: 'Not posted. The next check tries again',
  skipped: 'Skipped',
  paused: 'Paused',
  missed: 'Missed',
};

export function SchedulePage() {
  const [schedule, setSchedule] = useState<ScheduleView | null>(null);
  const [editing, setEditing] = useState<WeeklyRaid | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<ScheduleView>('GET', 'schedule').then(setSchedule, (problem) =>
      setError(messageOf(problem)),
    );
  }, []);

  async function send(method: string, path: string, body?: unknown) {
    setBusy(true);
    setError('');
    try {
      setSchedule(await api<ScheduleView>(method, path, body));
    } catch (problem) {
      setError(messageOf(problem));
      // A failed try is recorded, so show what happened to it.
      await api<ScheduleView>('GET', 'schedule').then(setSchedule, () => {});
    }
    setBusy(false);
    setRemoving(null);
    setConfirming(null);
  }

  const turn = ({ id, skipped: _, ...raid }: WeeklyRaid, on: boolean) =>
    send('PUT', `schedule/raids/${id}`, { ...raid, on, version: schedule?.version ?? null });

  /** A date whose signups should already be open is posted as soon as its raid is on. */
  const overdue = (raid: WeeklyRaid) =>
    schedule?.dates.find(
      (d) => d.weeklyId === raid.id && d.state === 'paused' && Date.parse(d.opensAt) <= Date.now(),
    );

  function dateRow(day: ScheduledDate) {
    const path = `schedule/raids/${day.weeklyId}/dates/${day.date}`;
    const key = `${day.weeklyId}/${day.date}`;
    const name = `${day.title}, ${raidDate(day.startTime)}`;
    const open = !['posted', 'missed', 'posting'].includes(day.state);
    const bad = ['failed', 'unsure', 'missed'].includes(day.state);
    return (
      <li key={key}>
        <div>
          {day.nightId ? <a href={`/night/${day.nightId}`}>{name}</a> : name}
          <p className={bad ? 'warn' : 'muted'}>
            {day.state === 'planned'
              ? `Signups open ${raidDate(day.opensAt)}, ${raidTime(day.opensAt)}`
              : STATES[day.state]}
            {day.reason && `. ${day.reason}`}
          </p>
        </div>
        {confirming === key ? (
          <div className="row">
            <button
              type="button"
              className="main"
              disabled={busy}
              onClick={() => send('POST', path, { action: 'post' })}
            >
              {busy ? 'Posting…' : 'Post to Discord'}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(null)}>
              Cancel
            </button>
          </div>
        ) : (
          open && (
            <div className="row">
              {day.state === 'skipped' ? (
                <button
                  type="button"
                  className="quiet"
                  aria-label={`Do not skip ${name}`}
                  disabled={busy}
                  onClick={() => send('POST', path, { action: 'unskip' })}
                >
                  Do not skip
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Post ${name} now`}
                    disabled={busy || !schedule?.ready}
                    onClick={() => setConfirming(key)}
                  >
                    Post now
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Skip ${name}`}
                    disabled={busy}
                    onClick={() => send('POST', path, { action: 'skip' })}
                  >
                    Skip
                  </button>
                </>
              )}
            </div>
          )
        )}
      </li>
    );
  }

  return (
    <main className="tools narrow">
      <ToolsHeader title="Weekly raids" />
      <p>
        Signups for these raids are posted for you. Tuesday and Thursday raids of the same kind
        share the week's softres.it sheet. Other days get their own.
      </p>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!schedule && !error && <p className="muted">Loading…</p>}
      {schedule && !schedule.ready && (
        <p className="problem">
          Nothing can be posted yet. First set up Discord in{' '}
          <a href="/settings#discord">Settings, under Discord &amp; Sheet</a>.
        </p>
      )}
      {schedule?.checkStopped && (
        <p className="problem">
          {schedule.checkedAt
            ? `The automatic check last ran ${ago(schedule.checkedAt, Date.now())}, so it seems to have stopped. `
            : 'The automatic check has not run yet. '}
          Until it runs, use <strong>Post now</strong>. The{' '}
          <a href="https://github.com/dogshep/lcaddon/blob/main/docs/azure-setup.md#post-weekly-raids-automatically">
            setup steps
          </a>{' '}
          explain how to start it.
        </p>
      )}
      {schedule?.raids.map((raid) =>
        editing?.id === raid.id ? null : (
          <section key={raid.id} className="panel stack" aria-label={raid.title}>
            <h2>
              {raid.title}, {WEEKDAYS[raid.weekday]}
            </h2>
            <p>
              {plural(raid.raidCount, 'raid')} of{' '}
              {RAID_TYPES.find((t) => t.id === raid.typeId)?.name ?? 'an old raid'} at{' '}
              {clock(raid.time)}. Signups open the {WEEKDAYS[raid.opensWeekday]} before at{' '}
              {clock(raid.opensTime)}.
            </p>
            <p className={raid.on ? 'need' : 'warn'} role="status">
              {raid.on ? 'On' : 'Paused. Nothing is posted until you turn it on.'}
            </p>
            {!raid.on && !schedule.ready && (
              <p className="muted">It can be turned on once Discord is set up.</p>
            )}
            {overdue(raid) && (
              <p>
                Signups for {raidDate(overdue(raid)?.startTime ?? '')} should already be open, so
                turning this on posts them within the hour. Skip that date below if you do not want
                it.
              </p>
            )}
            <div className="row">
              <button
                type="button"
                className={raid.on ? '' : 'main'}
                disabled={busy || (!raid.on && !schedule.ready)}
                onClick={() => turn(raid, !raid.on)}
              >
                {raid.on ? 'Pause' : 'Turn on'}
              </button>
              <button type="button" disabled={busy} onClick={() => setEditing(raid)}>
                Change
              </button>
              {removing === raid.id ? (
                <>
                  <button
                    type="button"
                    className="danger"
                    disabled={busy}
                    onClick={() => send('DELETE', `schedule/raids/${raid.id}`)}
                  >
                    Remove for good
                  </button>
                  <button type="button" onClick={() => setRemoving(null)}>
                    Keep it
                  </button>
                </>
              ) : (
                <button type="button" className="quiet" onClick={() => setRemoving(raid.id)}>
                  Remove
                </button>
              )}
            </div>
          </section>
        ),
      )}
      {schedule && editing && (
        <WeeklyForm
          key={editing.id}
          raid={editing}
          isNew={!schedule.raids.some((r) => r.id === editing.id)}
          version={schedule.version}
          onSaved={(view) => {
            setSchedule(view);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {schedule && !editing && (
        <button
          type="button"
          className={schedule.raids.length ? 'start' : 'main start'}
          onClick={() =>
            setEditing(
              newWeekly(schedule.raids.some((r) => r.weekday === TUESDAY) ? THURSDAY : TUESDAY),
            )
          }
        >
          Add a weekly raid
        </button>
      )}
      {schedule && !editing && schedule.raids.length > 0 && (
        <PingForm schedule={schedule} onSaved={setSchedule} />
      )}
      {schedule && schedule.dates.length > 0 && (
        <section>
          <h2>Dates</h2>
          <ul className="nights dates">{schedule.dates.map(dateRow)}</ul>
          {schedule.checkedAt && (
            <p className="muted">Last automatic check: {ago(schedule.checkedAt, Date.now())}.</p>
          )}
        </section>
      )}
    </main>
  );
}
