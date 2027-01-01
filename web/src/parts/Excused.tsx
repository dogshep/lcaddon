import { useState } from 'react';
import type { Send } from './Tools.tsx';

/** For someone who tells an officer ahead of time. Only officers ever see this. */
export function Excused(props: {
  nightId: string;
  person: string;
  /** The excuse they have, if any. */
  saved: { reason?: string } | undefined;
  busy: boolean;
  send: Send;
}) {
  const { nightId, person, saved, busy, send } = props;
  const [typed, setTyped] = useState<string | null>(null);
  const reason = typed ?? saved?.reason ?? '';
  const save = (excused: boolean) =>
    send('PUT', `nights/${nightId}/excuses`, { person, excused, reason });
  return (
    <form
      className="row note-form"
      onSubmit={(e) => {
        e.preventDefault();
        save(true);
        setTyped(null);
      }}
    >
      <label className="check">
        <input
          type="checkbox"
          checked={saved !== undefined}
          disabled={busy}
          onChange={(e) => save(e.target.checked)}
        />
        Excused
      </label>
      {saved && (
        <>
          <input
            aria-label="Reason for the excuse"
            placeholder="Reason (optional)"
            maxLength={200}
            value={reason}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button type="submit" disabled={busy || reason === (saved.reason ?? '')}>
            Save reason
          </button>
        </>
      )}
    </form>
  );
}
