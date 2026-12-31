import type { ConsumeNight, FoundLog, SavedLogs } from '@raid/shared';
import { useState } from 'react';
import { raidDate } from '../format.ts';

export interface LogChange {
  links?: string[];
  picked?: Record<string, string>;
  again?: boolean;
  otherDay?: boolean;
  file?: FoundLog;
  drop?: string;
}

/** Where officers say which Warcraft Logs reports belong to a night. */
export function ConsumeLinks(props: {
  night: ConsumeNight;
  ready: boolean;
  onSave: (change: LogChange) => Promise<SavedLogs | null>;
  /** Saves reports without this night. */
  onOwn: (links: string[]) => Promise<boolean>;
}) {
  const { night, ready, onSave, onOwn } = props;
  const saved = night.officer?.links ?? [];
  const [text, setText] = useState(saved.join('\n'));
  const [open, setOpen] = useState(night.logs.length === 0);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<{
    change: LogChange;
    reports: string;
    others: string[];
  } | null>(null);

  const save = async (change: LogChange) => {
    setBusy(true);
    setAsk(null);
    const reply = await onSave(change);
    setBusy(false);
    if (!reply) return;
    if ('otherDay' in reply) {
      const reports = reply.otherDay.map((r) => `${r.title}, ${raidDate(r.at)}`).join('; ');
      setAsk({ change, reports, others: reply.otherDay.map((r) => r.link) });
      return;
    }
    const links = reply.night.officer?.links ?? [];
    setText(links.join('\n'));
    setOpen(reply.night.logs.length === 0);
  };
  /** What does belong to this night is still saved on it. */
  const saveOwn = async (others: string[], all: string[]) => {
    const codes = others.map((link) => link.split('/').at(-1) ?? link);
    const rest = all.filter((link) => !codes.some((code) => link.includes(code)));
    setBusy(true);
    if (rest.join() === saved.join() || (await onSave({ links: rest }))) await onOwn(others);
    setBusy(false);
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
            <div className="row">
              <button
                type="button"
                className="start"
                disabled={busy}
                onClick={() => saveOwn(ask.others, ask.change.links ?? [])}
              >
                Save it on its own
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => save({ ...ask.change, otherDay: true })}
              >
                Save it on this night anyway
              </button>
            </div>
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
