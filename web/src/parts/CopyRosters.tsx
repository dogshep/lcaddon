import { inGameName, matchPeople, type NightView, nightText, placedIds } from '@raid/shared';
import { useState } from 'react';
import { ago } from '../format.ts';
import type { Send } from './Tools.tsx';

function NameForm(props: {
  person: string;
  known: string | null;
  hint: string;
  onSave: (name: string | null) => Promise<boolean>;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const name = typed ?? props.known ?? props.hint;
  return (
    <form
      className="row note-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await props.onSave(name.trim() || null)) setTyped(null);
      }}
    >
      <input
        aria-label={`In-game name of ${props.person}`}
        placeholder="First and last name"
        maxLength={48}
        value={name}
        onChange={(e) => setTyped(e.target.value)}
      />
      <button type="submit" disabled={name.trim() === (props.known ?? '')}>
        Save name
      </button>
    </form>
  );
}

/** Lists rostered people without an in-game name, then copies the night for the addon. */
export function CopyRosters(props: {
  view: NightView;
  /** Signups and reserves are being read again. */
  reading: boolean;
  send: Send;
  onClose: () => void;
}) {
  const { view, reading, send, onClose } = props;
  const [copied, setCopied] = useState('');
  const [failed, setFailed] = useState(false);
  const names = view.officer?.characters ?? {};
  const placed = placedIds(view.rosters);
  const reserves = view.sheets.flatMap((s) => s.reserves);
  const people = matchPeople([...view.signups, ...view.gone], reserves, view.matches)
    .people.filter((p) => placed.has(p.id))
    .map((p) => ({ ...p, known: inGameName(p, names) }));
  const missing = people.filter((p) => !p.known);
  const known = people.filter((p) => p.known);
  const notComing = [...view.gone, ...view.signups.filter((p) => p.status === 'absent')].filter(
    (p) => placed.has(p.id),
  );
  const oldSheets = view.sheets.filter((s) => s.error);
  // Only the times differ between two copies of the same rosters and reserves.
  const text = nightText(view, names, new Date());
  const content = text.replace(/^(night|sheet);.*$/gm, '');

  const list = (some: typeof people) => (
    <ul className="names">
      {some.map((p) => (
        <li key={p.id}>
          <span>{p.name}</span>
          <NameForm
            person={p.name}
            known={p.known}
            hint={p.character ?? ''}
            onSave={(name) => send('PUT', 'characters', { person: p.id, name })}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <section className="panel stack" aria-label="Copy for addon">
      <h2>Copy for addon</h2>
      <p>
        Copy this night, then type <strong>/lc</strong> in the game and paste it there. No addon
        yet? <a href="/LastCallRaids.zip">Download it</a> and follow the{' '}
        <a href="https://github.com/dogshep/lcaddon/blob/main/docs/addon.md">steps</a>.
      </p>
      {notComing.length > 0 && (
        <p className="warn">
          On a roster but no longer coming: {notComing.map((p) => p.name).join(', ')}
        </p>
      )}
      {view.jobsFailed && (
        <p className="warn">
          The boss jobs could not be read just now, so they are not in the copy. Refresh the page to
          try again.
        </p>
      )}
      {oldSheets.map((s) => (
        <p key={s.id} className="warn">
          softres.it could not be read just now.{' '}
          {s.refreshedAt
            ? `The reserves are from ${ago(s.refreshedAt, Date.now())}.`
            : 'No reserves are known.'}
        </p>
      ))}
      {failed && (
        <label>
          Your browser did not allow copying. Copy this text yourself:
          <textarea readOnly rows={6} value={text} />
        </label>
      )}
      <div className="row">
        <button
          type="button"
          className="main"
          disabled={reading}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(content);
              setFailed(false);
            } catch {
              setFailed(true);
            }
          }}
        >
          {reading ? 'Reading reserves…' : copied === content ? 'Copied' : 'Copy night'}
        </button>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {missing.length > 0 && (
        <div className="stack">
          <h3>In-game names to add ({missing.length})</h3>
          <p>
            The addon can only invite people by their first and last name in the game. You enter
            each name once. You can also copy without them and invite those people yourself.
          </p>
          {list(missing)}
        </div>
      )}
      {known.length > 0 && (
        <details>
          <summary>Names already known ({known.length})</summary>
          {list(known)}
        </details>
      )}
    </section>
  );
}
