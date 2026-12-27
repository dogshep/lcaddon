import { type FormEvent, useState } from 'react';
import { api, messageOf, saveOfficerKey } from '../api.ts';

const LATER = 'name-later';

/** Moves someone from the shared officer link to their own. */
export function YourName() {
  const [name, setName] = useState('');
  const [state, setState] = useState<'asking' | 'busy' | 'done' | 'later'>(
    sessionStorage.getItem(LATER) ? 'later' : 'asking',
  );
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState('busy');
    setError('');
    try {
      const { key } = await api<{ key: string }>('POST', 'officers', { name });
      saveOfficerKey(key);
      setState('done');
    } catch (problem) {
      setError(messageOf(problem));
      setState('asking');
    }
  }

  if (state === 'later') return null;
  if (state === 'done') {
    return (
      <p className="panel" role="status">
        Done. This browser now uses your own link. To use it on another device, copy it from{' '}
        <a href="/settings#officers">Settings</a>.
      </p>
    );
  }
  return (
    <form className="panel stack" onSubmit={submit}>
      <h2>Get your own officer link</h2>
      <p>
        You are using the link all officers share. With your own, the activity log can show who
        changed what.
      </p>
      <label>
        Your name
        <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="main" disabled={state === 'busy'}>
          Get my link
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            sessionStorage.setItem(LATER, 'yes');
            setState('later');
          }}
        >
          Later
        </button>
      </div>
    </form>
  );
}
