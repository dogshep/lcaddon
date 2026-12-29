import { easternDate, type NightSummary, RAID_TYPES } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';

const FIRST = 'onyxias-lair';

/** Starts recording the loot of a raid that has no raid night. */
export function RecordLoot() {
  const today = easternDate(new Date().toISOString());
  const [open, setOpen] = useState(false);
  const [nights, setNights] = useState<NightSummary[]>([]);
  const [typeId, setTypeId] = useState(FIRST);
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) {
    return (
      <button
        type="button"
        className="start"
        onClick={() => {
          setOpen(true);
          // Only for pointing to a planned night, so the form works without it.
          api<NightSummary[]>('GET', 'nights').then(setNights, () => {});
        }}
      >
        Record loot only
      </button>
    );
  }

  const planned = nights.find(
    (n) =>
      !n.lootOnly && easternDate(n.startTime) === date && n.raids.some((r) => r.typeId === typeId),
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { id } = await api<{ id: string }>('POST', 'loot', { typeId, date });
      location.href = `/night/${id}`;
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <form className="panel stack" aria-label="Record loot only" onSubmit={submit}>
      <h2>Record loot only</h2>
      <p className="muted">
        For a raid without a signup, such as a pug Onyxia. It doesn't count for attendance.
      </p>
      <label>
        Raid
        <select value={typeId} onChange={(e) => setTypeId(e.target.value)}>
          {RAID_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date
        <input
          type="date"
          required
          max={today}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {planned && (
        <p className="problem" role="status">
          <a href={`/night/${planned.id}`}>{planned.title}</a> is planned for that day. Add its loot
          there. Continue only if this was a different run.
        </p>
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="main" disabled={busy}>
          {busy ? 'Opening…' : 'Continue'}
        </button>
        <button type="button" className="quiet" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
