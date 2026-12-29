import {
  type MissingRegular,
  type MissingView,
  type Night,
  nudgeText,
  type Person,
  playerOf,
} from '@raid/shared';
import { useState } from 'react';
import { api } from '../api.ts';
import { plural } from '../format.ts';
import { signupLink } from './NightHeader.tsx';
import type { Send } from './Tools.tsx';

interface Props {
  night: Night;
  missing: MissingView;
  /** People who are coming without reserves, or null when the night has no sheet. */
  without: Person[] | null;
  send: Send;
}

type Someone = Pick<MissingRegular, 'id' | 'name' | 'className'>;

const className = (p: Someone) => `name ${p.className?.toLowerCase() ?? 'unknown'}`;

function raided({ weeks }: MissingRegular, counted: number) {
  if (counted === 1) return 'raided in the only week so far';
  return `raided ${weeks} of the last ${counted} weeks`;
}

/** Copies a message that tags people once an officer pastes it in Discord. */
function CopyMessage(props: { about: 'signup' | 'reserves'; night: Night; people: Someone[] }) {
  const { about, night, people } = props;
  const [busy, setBusy] = useState(false);
  /** Who the last copy was about, and what it could not do. */
  const [done, setDone] = useState<{ ids: string; plain: string[]; text: string | null }>();
  const ids = people.map((p) => p.id).join(',');
  const links =
    about === 'signup'
      ? night.eventId
        ? [signupLink(night.eventId)]
        : []
      : [...new Set(night.raids.flatMap((r) => r.sheetId ?? []))].map(
          (id) => `https://softres.it/raid/${id}`,
        );

  async function copy() {
    setBusy(true);
    const tags = api<{ tags: Record<string, string> }>(
      'GET',
      `nights/${night.id}/tags?people=${ids}`,
    )
      .then((reply) => reply.tags)
      // Names alone still make a useful message.
      .catch(() => ({}) as Record<string, string>);
    const text = tags.then((found) => nudgeText({ about, night, people, tags: found, links }));
    let refused = false;
    try {
      // Some browsers only allow copying right after a click, so they get a promise of the text.
      const blob = text.then((t) => new Blob([t], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
    } catch {
      refused = true;
    }
    const found = await tags;
    const plain = people.filter((p) => !found[p.id]).map((p) => p.name);
    setDone({ ids, plain, text: refused ? await text : null });
    setBusy(false);
  }

  const current = done?.ids === ids ? done : null;
  return (
    <div className="stack">
      <div className="row">
        <button
          type="button"
          disabled={busy}
          aria-label={
            about === 'signup' ? 'Copy message about signups' : 'Copy message about reserves'
          }
          onClick={copy}
        >
          {busy ? 'Looking up Discord names…' : 'Copy message'}
        </button>
      </div>
      <div role="status">
        {current && !current.text && (
          <p>
            {current.plain.length < people.length
              ? 'Copied. Paste it in Discord to ping them.'
              : 'Copied.'}
          </p>
        )}
        {current && current.plain.length > 0 && (
          <p className="warn">
            Their Discord user wasn’t found, so they won’t be pinged: {current.plain.join(', ')}
          </p>
        )}
      </div>
      {current?.text && (
        <label>
          Your browser did not allow copying. Copy this text yourself:
          <textarea readOnly rows={5} value={current.text} />
        </label>
      )}
    </div>
  );
}

/** Regulars who haven't answered and people without reserves, for officers. Closed at first. */
export function Missing({ night, missing, without, send }: Props) {
  const { weeks, regulars, unlisted } = missing;
  const [busy, setBusy] = useState('');
  const list = async (person: string, listed: boolean) => {
    setBusy(person);
    await send('PUT', `nights/${night.id}/unlisted`, { person, listed });
    setBusy('');
  };
  const counts = [
    regulars.length > 0 && plural(regulars.length, 'regular'),
    without && without.length > 0 && `${without.length} without reserves`,
  ].filter(Boolean);
  // An alt shares its main's Discord user, who should be asked once.
  const toAsk = [
    ...new Map((without ?? []).map((p) => [playerOf(p), { ...p, id: playerOf(p) }])).values(),
  ];
  return (
    <details className="missing">
      <summary>{counts.length > 0 ? `Missing: ${counts.join(', ')}` : 'Nobody is missing'}</summary>
      <div className="stack">
        {weeks === 0 && (
          <p className="muted">
            Regulars show here once a raid of this size is finished with Finish night.
          </p>
        )}
        {regulars.length > 0 && (
          <>
            <h3>Not signed up ({regulars.length})</h3>
            <ul>
              {regulars.map((p) => (
                <li key={p.id} className="missing-person">
                  <span>
                    <span className={className(p)}>{p.name}</span>{' '}
                    <span className="muted">
                      {raided(p, weeks)}
                      {p.reserved && ', has reserves'}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="link"
                    aria-label={`Stop listing ${p.name}`}
                    title="For someone who left or is away. They come back by raiding regularly again."
                    disabled={busy !== ''}
                    onClick={() => list(p.id, false)}
                  >
                    Stop listing
                  </button>
                </li>
              ))}
            </ul>
            <CopyMessage about="signup" night={night} people={regulars} />
          </>
        )}
        {without && without.length > 0 && (
          <>
            <h3>No reserves yet ({without.length})</h3>
            <p>
              {without.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ', '}
                  <span className={className(p)}>{p.name}</span>
                </span>
              ))}
            </p>
            <CopyMessage about="reserves" night={night} people={toAsk} />
          </>
        )}
        {unlisted.length > 0 && (
          <>
            <h3>Not listed anymore</h3>
            <ul>
              {unlisted.map((p) => (
                <li key={p.id} className="missing-person">
                  <span className={className(p)}>{p.name}</span>
                  <button
                    type="button"
                    className="link"
                    aria-label={`List ${p.name} again`}
                    disabled={busy !== ''}
                    onClick={() => list(p.id, true)}
                  >
                    List again
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </details>
  );
}
