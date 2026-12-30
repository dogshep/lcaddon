import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { type RaidDraft, RaidsForm, toRaidInput } from './RaidsForm.tsx';

/** Plans a night from a signup and a sheet that already exist. */
export function PasteNight(props: { raids: RaidDraft[]; setRaids: (raids: RaidDraft[]) => void }) {
  const { raids, setRaids } = props;
  const [eventLink, setEventLink] = useState('');
  const [sheetLink, setSheetLink] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A Raid-Helper event brings its own time, which isn't known until it is read.
  const startTime = eventLink.trim() ? undefined : raids[0]?.startTime || undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { id } = await api<{ id: string }>('POST', 'nights', {
        eventLink,
        title: title || undefined,
        startTime,
        raids: raids.map((r) => toRaidInput({ ...r, sheetLink: r.sheetLink || sheetLink })),
      });
      location.href = `/night/${id}`;
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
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
          <RaidsForm raids={raids} onChange={setRaids} startTime={startTime} />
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
