import type { ScheduleView } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';

export function PingForm(props: { schedule: ScheduleView; onSaved: (view: ScheduleView) => void }) {
  const { schedule, onSaved } = props;
  const [ping, setPing] = useState(schedule.ping);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNote('');
    setError('');
    try {
      const view = await api<ScheduleView>('PUT', 'schedule/ping', {
        ping,
        version: schedule.version,
      });
      onSaved(view);
      setPing(view.ping);
      setNote(view.ping ? 'Saved.' : 'Saved. Nobody is pinged.');
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  return (
    <form className="panel stack" onSubmit={save}>
      <label>
        Discord role to ping when signups post
        <span className="muted">
          Type the role's name. Leave empty to ping nobody. It is pinged at most once every 24
          hours, however many signups post, and never between 11 PM and 8 AM Eastern.
        </span>
        <input maxLength={100} value={ping} onChange={(e) => setPing(e.target.value)} />
      </label>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="start" disabled={busy}>
        {busy ? 'Saving…' : 'Save ping'}
      </button>
      {note && <p role="status">{note}</p>}
    </form>
  );
}
