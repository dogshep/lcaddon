import type { ConsumeNight, ConsumeNights, SavedLogs } from '@raid/shared';
import { useState } from 'react';
import { raidDate } from '../format.ts';
import type { LogChange } from './ConsumeLinks.tsx';

/** For a raid that isn't in the planner. */
export function OtherReport({ onSave }: { onSave: (link: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Check another report</summary>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const done = await onSave(link.trim());
          setBusy(false);
          if (!done) return;
          setLink('');
          setOpen(false);
        }}
      >
        <label>
          Report link
          <input
            value={link}
            placeholder="https://forever.warcraftlogs.com/reports/…"
            onChange={(e) => setLink(e.target.value)}
          />
        </label>
        <p className="muted">
          For any raid, also one without a raid night here. It is saved under the report’s own name
          and date. Everyone can see the results, but not the link.
        </p>
        <div className="row">
          <button type="submit" disabled={busy || !link.trim()}>
            {busy ? 'Reading…' : 'Check and save'}
          </button>
        </div>
      </form>
    </details>
  );
}

/** What officers can do with a report that was saved without a raid night. */
export function OwnReport(props: {
  night: ConsumeNight;
  nights: ConsumeNights['nights'];
  onSave: (change: LogChange) => Promise<SavedLogs | null>;
  onMove: (nightId: string) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const { night, nights, onSave, onMove, onRemove } = props;
  // The raid of the same evening is the likely one.
  const away = (at: string) => Math.abs(Date.parse(at) - Date.parse(night.startTime));
  const [target, setTarget] = useState(
    () => [...nights].sort((a, b) => away(a.startTime) - away(b.startTime))[0]?.id ?? '',
  );
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const link = night.officer?.links[0];
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    await action();
    setBusy(false);
  };
  return (
    <div className="stack">
      <div className="row">
        {link ? (
          <>
            <a href={link}>Open on Warcraft Logs</a>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => onSave({ again: true }))}
            >
              {busy ? 'Working…' : 'Read again'}
            </button>
          </>
        ) : (
          <span className="muted">From a combat log file</span>
        )}
        {sure ? (
          <>
            <button type="button" className="danger" disabled={busy} onClick={() => run(onRemove)}>
              Remove these results
            </button>
            <button type="button" disabled={busy} onClick={() => setSure(false)}>
              Keep them
            </button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => setSure(true)}>
            Remove
          </button>
        )}
      </div>
      {nights.length > 0 && (
        <div className="row move">
          <label>
            Move to
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {nights.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}, {raidDate(n.startTime)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busy || !target}
            onClick={() => run(() => onMove(target))}
          >
            Move these results there
          </button>
        </div>
      )}
    </div>
  );
}
