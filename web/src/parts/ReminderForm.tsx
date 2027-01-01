import type { ReminderPreview, ReminderRoles, SettingsView } from '@raid/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';

/** The name officers gave the role, picked for them until they save a choice. */
const USUAL_ROLE = 'ForeverRaider';

/** The Sunday DM to raiders who haven't answered a Tuesday or Thursday signup. */
export function ReminderForm(props: {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
}) {
  const { settings, onSaved } = props;
  const ready = settings.hasDiscordBot && settings.discord !== null;
  const [roles, setRoles] = useState<ReminderRoles['roles']>([]);
  const [roleId, setRoleId] = useState(settings.reminder?.roleId ?? '');
  const [on, setOn] = useState(settings.reminder?.on ?? false);
  const [preview, setPreview] = useState<ReminderPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    api<ReminderRoles>('GET', 'reminder/roles').then(
      (found) => {
        setRoles(found.roles);
        const usual = found.roles.find((r) => r.name === USUAL_ROLE);
        if (usual) setRoleId((chosen) => chosen || usual.id);
      },
      (e) => setError(messageOf(e)),
    );
  }, [ready]);

  /** One request at a time, with its problem shown. */
  async function run(request: () => Promise<void>) {
    setBusy(true);
    setNote('');
    setError('');
    try {
      await request();
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  const save = (e: FormEvent) => {
    e.preventDefault();
    setPreview(null);
    run(async () => {
      onSaved(await api<SettingsView>('PUT', 'reminder', { roleId, on }));
      setNote(on ? 'Saved. The reminder goes out on Sunday around noon.' : 'Saved. It is off.');
    });
  };

  return (
    <form className="panel stack" onSubmit={save}>
      <h2>Sunday signup reminder</h2>
      <p className="muted">
        On Sunday around noon Eastern, a bot sends one direct message to each person with this role
        who hasn't answered the coming Tuesday or Thursday signup. Officers decide who has the role.
      </p>
      {!settings.hasDiscordBot && (
        <p className="warn">
          First, follow the{' '}
          <a href="https://github.com/dogshep/lcaddon/blob/main/docs/azure-setup.md#remind-raiders-who-have-not-signed-up">
            bot setup steps
          </a>
          , once.
        </p>
      )}
      {settings.hasDiscordBot && !settings.discord && (
        <p className="warn">First, set up posting signups to Discord.</p>
      )}
      {ready && (
        <>
          <label>
            Remind people with
            <select required value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              <option value="">Pick one</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
            Send the reminder
          </label>
          <button type="submit" className="start" disabled={busy}>
            Save reminder
          </button>
          {settings.reminder && (
            <button
              type="button"
              className="start"
              disabled={busy}
              onClick={() =>
                run(async () => setPreview(await api<ReminderPreview>('GET', 'reminder')))
              }
            >
              Who would get it now
            </button>
          )}
        </>
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {note && <p role="status">{note}</p>}
      {preview && (
        <div role="status">
          {preview.nights.length === 0 ? (
            <p>There are no signups for the coming Tuesday or Thursday yet.</p>
          ) : (
            <>
              <p>
                {preview.people.length === 0
                  ? 'Everyone with the role has answered.'
                  : `${preview.people.length} would get it. Nothing was sent.`}
              </p>
              <ul>
                {preview.people.map((p) => (
                  <li key={`${p.name}-${p.nights.join()}`}>
                    {p.name}: {p.nights.join(', ')}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </form>
  );
}
