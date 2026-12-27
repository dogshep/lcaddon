import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { newRaid, type RaidDraft, RaidsForm, toRaidInput } from '../parts/RaidsForm.tsx';

const PRESETS: { name: string; raids: () => RaidDraft[] }[] = [
  {
    name: 'Two Hyjal raids',
    raids: () => [newRaid('hyjal-summit', 'Raid 1'), newRaid('hyjal-summit', 'Raid 2')],
  },
  { name: "Onyxia's Lair", raids: () => [newRaid('onyxias-lair', "Onyxia's Lair")] },
  {
    name: '10-player raids',
    raids: () => [1, 2, 3, 4].map((n) => newRaid('barrow-deeps', `Group ${n}`)),
  },
];

export function NewNight() {
  const [preset, setPreset] = useState(0);
  const [raids, setRaids] = useState(() => PRESETS[0]?.raids() ?? []);
  const [eventLink, setEventLink] = useState('');
  const [sheetLink, setSheetLink] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { id } = await api<{ id: string }>('POST', 'nights', {
        eventLink,
        title: title || undefined,
        startTime: eventLink.trim() ? undefined : raids[0]?.startTime,
        raids: raids.map((r) => toRaidInput({ ...r, sheetLink: r.sheetLink || sheetLink })),
      });
      location.href = `/night/${id}`;
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>Plan a raid night</h2>
      <div className="choices">
        {PRESETS.map((p, i) => (
          <label key={p.name}>
            <input
              type="radio"
              name="preset"
              checked={preset === i}
              onChange={() => {
                setPreset(i);
                setRaids(p.raids());
              }}
            />
            {p.name}
          </label>
        ))}
      </div>
      <label>
        Raid-Helper event link
        <input
          value={eventLink}
          placeholder="https://raid-helper.xyz/event/…"
          onChange={(e) => setEventLink(e.target.value)}
        />
      </label>
      <label>
        softres.it link
        <input
          value={sheetLink}
          placeholder="https://softres.it/raid/…"
          onChange={(e) => setSheetLink(e.target.value)}
        />
      </label>
      <details>
        <summary>More options</summary>
        <div className="stack">
          <p className="muted">
            The title and time come from Raid-Helper. Without an event, give the first raid a start
            time.
          </p>
          <label>
            Title
            <input maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <RaidsForm raids={raids} onChange={setRaids} />
        </div>
      </details>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="main start" disabled={busy}>
        {busy ? 'Reading signups…' : 'Create raid night'}
      </button>
    </form>
  );
}
