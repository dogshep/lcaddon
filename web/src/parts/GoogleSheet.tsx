import type { SettingsView } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';

/** Connects the guild's Google Sheet, which gets a tab for each night. */
export function GoogleSheet(props: {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
}) {
  const { version, google } = props.settings;
  /** Null until someone types. */
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const link = typed ?? google.link ?? '';

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      props.onSaved(await api<SettingsView>('PATCH', 'settings', { version, googleLink: link }));
      setTyped(null);
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  return (
    <form className="panel stack" onSubmit={save}>
      <h2>Google Sheet</h2>
      {google.email ? (
        <>
          <p>
            Each raid night gets its own tab, which follows its signups, reserves and saved rosters.
            Share the sheet with <strong className="name">{google.email}</strong> as an Editor, then
            paste its link here.
          </p>
          <label>
            Google Sheet link
            <input
              value={link}
              placeholder="https://docs.google.com/spreadsheets/d/…"
              onChange={(e) => setTyped(e.target.value)}
            />
          </label>
          {error && (
            <p className="problem" role="alert">
              {error}
            </p>
          )}
          {google.link && <p role="status">Connected.</p>}
          <button type="submit" className="start" disabled={busy}>
            {busy ? 'Checking…' : 'Save Google Sheet'}
          </button>
        </>
      ) : (
        <p>
          This is not set up yet. The{' '}
          <a href="https://github.com/dogshep/lcaddon/blob/main/docs/google-sheet-setup.md">
            setup steps
          </a>{' '}
          take about ten minutes, once.
        </p>
      )}
    </form>
  );
}
