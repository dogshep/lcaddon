import type { ConsumeNight, SavedLogs } from '@raid/shared';
import { useState } from 'react';
import { raidDate } from '../format.ts';

export interface LogChange {
  links?: string[];
  picked?: Record<string, string>;
  again?: boolean;
  otherDay?: boolean;
}

/** Where officers say which Warcraft Logs reports belong to a night. */
export function ConsumeLinks(props: {
  night: ConsumeNight;
  ready: boolean;
  onSave: (change: LogChange) => Promise<SavedLogs | null>;
}) {
  const { night, ready, onSave } = props;
  const saved = night.officer?.links ?? [];
  const [text, setText] = useState(saved.join('\n'));
  const [open, setOpen] = useState(saved.length === 0);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<{ change: LogChange; reports: string } | null>(null);

  const save = async (change: LogChange) => {
    setBusy(true);
    setAsk(null);
    const reply = await onSave(change);
    setBusy(false);
    if (!reply) return;
    if ('otherDay' in reply) {
      const reports = reply.otherDay.map((r) => `${r.title}, ${raidDate(r.at)}`).join('; ');
      setAsk({ change, reports });
      return;
    }
    const links = reply.night.officer?.links ?? [];
    setText(links.join('\n'));
    setOpen(links.length === 0);
  };
  const links = text.split('\n').flatMap((x) => x.trim() || []);

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Warcraft Logs reports{saved.length > 0 && ` (${saved.length})`}</summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          save({ links });
        }}
      >
        {!ready && (
          <p className="warn">
            This site has no Warcraft Logs key yet, so it can’t read reports. The setup guide on
            GitHub says how to add one.
          </p>
        )}
        <label>
          Report links, one per line
          <textarea
            rows={3}
            value={text}
            placeholder="https://forever.warcraftlogs.com/reports/…"
            onChange={(e) => {
              setText(e.target.value);
              setAsk(null);
            }}
          />
        </label>
        <p className="muted">
          Reports must be Public or Unlisted. Everyone can see the results, but not these links.
        </p>
        {ask && (
          <div role="alert">
            <p className="warn">This isn’t from the evening of this raid: {ask.reports}.</p>
            <button
              type="button"
              disabled={busy}
              onClick={() => save({ ...ask.change, otherDay: true })}
            >
              Save it anyway
            </button>
          </div>
        )}
        <div className="row">
          <button type="submit" disabled={busy || (links.length === 0 && saved.length === 0)}>
            {busy ? 'Reading…' : 'Save reports'}
          </button>
          {saved.length > 0 && (
            <button type="button" disabled={busy} onClick={() => save({ again: true })}>
              Read again
            </button>
          )}
        </div>
      </form>
    </details>
  );
}
