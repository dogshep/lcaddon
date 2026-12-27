import { RAID_TYPES, type ScheduleView, WEEKDAYS, type WeeklyRaid } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';

/** The usual raid, so an officer only changes what differs. */
export const newWeekly = (weekday: number): WeeklyRaid => ({
  id: crypto.randomUUID(),
  title: RAID_TYPES[0]?.name ?? '',
  typeId: RAID_TYPES[0]?.id ?? '',
  raidCount: 2,
  weekday,
  time: '20:00',
  opensWeekday: 5,
  opensTime: '18:00',
  text: '',
  reserveLimit: 2,
  discordLogin: false,
  channelLink: null,
  on: false,
  skipped: [],
});

function DayAndTime(props: {
  label: string;
  day: number;
  time: string;
  onChange: (day: number, time: string) => void;
}) {
  const { label, day, time, onChange } = props;
  return (
    <div className="day-time">
      <label>
        {label}
        <select value={day} onChange={(e) => onChange(Number(e.target.value), time)}>
          {WEEKDAYS.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Eastern time
        <input
          type="time"
          required
          value={time}
          onChange={(e) => onChange(day, e.target.value.slice(0, 5))}
        />
      </label>
    </div>
  );
}

export function WeeklyForm(props: {
  raid: WeeklyRaid;
  isNew: boolean;
  version: string | null;
  onSaved: (view: ScheduleView) => void;
  onClose: () => void;
}) {
  const { isNew, version, onSaved, onClose } = props;
  const [raid, setRaid] = useState(props.raid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = (patch: Partial<WeeklyRaid>) => setRaid({ ...raid, ...patch });
  const type = RAID_TYPES.find((t) => t.id === raid.typeId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { id, skipped: _, ...input } = raid;
    try {
      onSaved(await api<ScheduleView>('PUT', `schedule/raids/${id}`, { ...input, version }));
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>{isNew ? 'Add a weekly raid' : `Change ${props.raid.title}`}</h2>
      <label>
        Raid
        <select
          value={raid.typeId}
          onChange={(e) => {
            const next = RAID_TYPES.find((t) => t.id === e.target.value);
            // Keep a title the officer wrote.
            const title = raid.title === type?.name ? (next?.name ?? '') : raid.title;
            change({ typeId: e.target.value, title });
          }}
        >
          {RAID_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.size})
            </option>
          ))}
        </select>
      </label>
      <label>
        How many raids at once
        <input
          type="number"
          required
          min={1}
          max={8}
          value={raid.raidCount || ''}
          onChange={(e) => change({ raidCount: Number(e.target.value) })}
        />
      </label>
      <DayAndTime
        label="Raid day"
        day={raid.weekday}
        time={raid.time}
        onChange={(weekday, time) => change({ weekday, time })}
      />
      <DayAndTime
        label="Signups open the last"
        day={raid.opensWeekday}
        time={raid.opensTime}
        onChange={(opensWeekday, opensTime) => change({ opensWeekday, opensTime })}
      />
      <details>
        <summary>More options</summary>
        <div className="stack">
          <label>
            Title
            <span className="muted">The date is added for you.</span>
            <input
              required
              maxLength={60}
              value={raid.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            Extra text for the signup
            <textarea
              rows={3}
              maxLength={1000}
              value={raid.text}
              onChange={(e) => change({ text: e.target.value })}
            />
          </label>
          <label>
            Reserves per character
            <input
              type="number"
              required
              min={1}
              max={10}
              value={raid.reserveLimit || ''}
              onChange={(e) => change({ reserveLimit: Number(e.target.value) })}
            />
          </label>
          <div className="checks">
            <label>
              <input
                type="checkbox"
                checked={raid.discordLogin}
                onChange={(e) => change({ discordLogin: e.target.checked })}
              />
              Raiders must sign in with Discord to reserve
            </label>
          </div>
          <label>
            Another Discord channel or forum link
            <input
              value={raid.channelLink ?? ''}
              placeholder="Leave empty to use the one in Settings"
              onChange={(e) => change({ channelLink: e.target.value || null })}
            />
          </label>
        </div>
      </details>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="main" disabled={busy}>
          {busy ? 'Saving…' : 'Save weekly raid'}
        </button>
        <button type="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
