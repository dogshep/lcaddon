import type { OfficerInfo, OfficersView } from '@raid/shared';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, messageOf, officerKey, officerLink, saveOfficerKey } from '../api.ts';
import { calendarDate } from '../format.ts';

const used = (o: OfficerInfo) =>
  o.lastUsed ? `Last used ${calendarDate(o.lastUsed)}` : 'Not used yet';

function NewLink({ name, link }: { name: string; link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="stack">
      <p role="status">
        Send this link to {name} privately. It is shown only once, and it works for whoever has it.
      </p>
      <input readOnly aria-label={`Officer link for ${name}`} value={link} />
      <button
        type="button"
        className="start"
        onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
      >
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}

export function Officers({ onSharedOff }: { onSharedOff: () => void }) {
  const [view, setView] = useState<OfficersView | null>(null);
  const [name, setName] = useState('');
  const [made, setMade] = useState<{ name: string; link: string } | null>(null);
  /** What the officer still has to confirm, such as "remove/3f2a". */
  const [asking, setAsking] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => api<OfficersView>('GET', 'officers').then(setView), []);
  useEffect(() => {
    load().catch((problem) => setError(messageOf(problem)));
  }, [load]);

  if (!view) {
    return error ? (
      <p className="problem" role="alert">
        {error}
      </p>
    ) : null;
  }
  const { you, officers, sharedLink } = view;
  const shared = you === 'shared';

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNote('');
    setMade(null);
    setAsking('');
    try {
      await work();
      await load();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  const add = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      const { key } = await api<{ key: string }>('POST', 'officers', { name });
      if (shared) {
        saveOfficerKey(key);
        setNote('This browser now uses your own link.');
      } else setMade({ name, link: officerLink(key) });
      setName('');
    });
  };
  const replace = (o: OfficerInfo) =>
    run(async () => {
      const { key } = await api<{ key: string }>('POST', `officers/${o.id}/replace`);
      if (o.id === you) {
        saveOfficerKey(key);
        setNote('Your old link no longer works. Copy the new one for your other devices.');
      } else setMade({ name: o.name, link: officerLink(key) });
    });
  const remove = (o: OfficerInfo) =>
    run(async () => {
      await api('DELETE', `officers/${o.id}`);
      setNote(
        sharedLink
          ? `${o.name}'s link no longer works. They can still get in with the shared link until you turn it off.`
          : `${o.name}'s link no longer works.`,
      );
    });
  const turnOff = () =>
    run(async () => {
      await api('POST', 'officers/shared-off');
      setNote('The shared link no longer works.');
      onSharedOff();
    });

  const confirm = (question: string, action: string, act: () => void) => (
    <div className="row">
      <span>{question}</span>
      <button type="button" className="danger" disabled={busy} onClick={act}>
        {action}
      </button>
      <button type="button" className="quiet" onClick={() => setAsking('')}>
        Cancel
      </button>
    </div>
  );

  return (
    <section className="panel stack" aria-label="Officers">
      <h2>Officers</h2>
      <p>
        Everyone here can change rosters and settings. Each link is personal, so the{' '}
        <a href="/activity">activity log</a> can show who did what.
      </p>
      {officers.length > 0 && (
        <ul className="nights">
          {officers.map((o) => (
            <li key={o.id}>
              <span className="name">
                {o.name}
                {o.id === you && ' (you)'}
              </span>
              <span className="muted">{used(o)}</span>
              {asking === `replace/${o.id}` ? (
                confirm('The current link stops working.', 'Replace it now', () => replace(o))
              ) : asking === `remove/${o.id}` ? (
                confirm(`${o.name} loses officer access.`, 'Remove now', () => remove(o))
              ) : (
                <div className="row">
                  {o.id === you && (
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard
                          .writeText(officerLink(officerKey() ?? ''))
                          .then(() => setNote('Your link is copied. Keep it to yourself.'))
                      }
                    >
                      Copy my link
                    </button>
                  )}
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Replace the link of ${o.name}`}
                    onClick={() => setAsking(`replace/${o.id}`)}
                  >
                    Replace link
                  </button>
                  {o.id !== you && (
                    <button
                      type="button"
                      className="quiet"
                      aria-label={`Remove ${o.name}`}
                      onClick={() => setAsking(`remove/${o.id}`)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {note && <p role="status">{note}</p>}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {made && <NewLink key={made.link} {...made} />}
      <form className="stack" onSubmit={add}>
        <label>
          {shared ? 'Your name' : 'Name of a new officer'}
          <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" className="start" disabled={busy}>
          {shared ? 'Get my own link' : 'Add officer'}
        </button>
      </form>
      {sharedLink && (
        <div className="stack">
          <h3>Shared link</h3>
          <p>
            The link all officers shared still works, and its changes show as “Shared link”. Turn it
            off once everyone is on the list above.
          </p>
          {shared ? (
            <p className="muted">You are using it now. Get your own link first.</p>
          ) : asking === 'shared' ? (
            confirm(
              `Only ${officers.map((o) => o.name).join(', ')} will still get in.`,
              'Turn it off now',
              turnOff,
            )
          ) : (
            <button type="button" className="start" onClick={() => setAsking('shared')}>
              Turn off the shared link
            </button>
          )}
        </div>
      )}
    </section>
  );
}
