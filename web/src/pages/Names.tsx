import type { DiscordNameRow, DiscordNamesView } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { plural } from '../format.ts';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';

type Choice = { member: string | null } | { outside: true };

function Discord(props: {
  row: DiscordNameRow;
  members: DiscordNamesView['members'];
  busy: boolean;
  onPick: (choice: Choice) => void;
}) {
  const { row, members, busy, onPick } = props;
  const [changing, setChanging] = useState(false);
  const pick = (choice: Choice) => {
    setChanging(false);
    onPick(choice);
  };
  // Without the member list there is nobody to change an automatic match to.
  if (row.state === 'unknown' && row.automatic) return <span className="muted">–</span>;

  const done = ['exact', 'set', 'outside', 'left'].includes(row.state);
  if (!changing && done) {
    return (
      <>
        {row.member?.name ?? (
          <span className="muted">
            {row.state === 'outside' ? 'Not in our Discord' : 'Not in the server now'}
          </span>
        )}{' '}
        <button
          type="button"
          aria-label={`Change ${row.name}`}
          disabled={busy}
          onClick={() => setChanging(true)}
        >
          Change
        </button>
      </>
    );
  }
  const { likely } = row;
  return (
    <div className="row">
      {changing && row.automatic && (
        <p className="problem" role="alert">
          This was matched by the Discord account they used on Raid-Helper or softres.it, so it is
          normally right.
        </p>
      )}
      {members.length > 0 && (
        <select
          aria-label={`Discord name of ${row.name}`}
          value=""
          disabled={busy}
          onChange={(e) => e.target.value && pick({ member: e.target.value })}
        >
          <option value="">Pick a member…</option>
          {members.map((m) => (
            <option key={m.code} value={m.code}>
              {m.name}
              {m.taken ? ' (already matched)' : ''}
            </option>
          ))}
        </select>
      )}
      {likely && (
        <button type="button" disabled={busy} onClick={() => pick({ member: likely.code })}>
          Use “{likely.name}”
        </button>
      )}
      {row.state !== 'outside' && (
        <button
          type="button"
          aria-label={`${row.name} is not in our Discord`}
          disabled={busy}
          onClick={() => pick({ outside: true })}
        >
          Not in our Discord
        </button>
      )}
      {changing && (
        <>
          {row.state !== 'exact' && (
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => pick({ member: null })}
            >
              {row.automatic ? 'Use the automatic match' : 'Remove'}
            </button>
          )}
          <button type="button" className="quiet" onClick={() => setChanging(false)}>
            Cancel
          </button>
        </>
      )}
    </div>
  );
}

export function NamesPage() {
  const [view, setView] = useState<DiscordNamesView | null>(null);
  const [error, setError] = useState('');
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<DiscordNamesView>('GET', 'discord-names').then(setView, (problem) =>
      setError(messageOf(problem)),
    );
  }, []);

  async function save(person: string, choice: Choice) {
    setBusy(true);
    setError('');
    try {
      setView(await api<DiscordNamesView>('PUT', `discord-names/${person}`, choice));
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  const wanted = find.trim().toLowerCase();
  const shown = (view?.people ?? []).filter((p) =>
    `${p.name}\n${p.character ?? ''}\n${p.member?.name ?? ''}`.toLowerCase().includes(wanted),
  );
  const unset = view?.people.filter((p) => p.state === 'unset').length ?? 0;

  return (
    <main className="tools">
      <ToolsHeader title="Names" />
      <p className="muted">
        Who everyone is in Discord. Only officers can see this. People who signed up in Raid-Helper,
        or reserved on softres.it while logged in there, are matched by themselves.
      </p>
      {view?.error && (
        <p className="problem" role="alert">
          {view.error}
        </p>
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!view && !error && <p className="muted">Loading…</p>}
      {view && view.people.length === 0 && <p>Nobody has signed up for a night yet.</p>}
      {view && view.people.length > 0 && (
        <>
          <div className="raid-form">
            <label>
              Find
              <input
                type="search"
                placeholder="A name or character"
                value={find}
                onChange={(e) => setFind(e.target.value)}
              />
            </label>
          </div>
          {!view.error && (
            <p role="status">
              {unset === 0
                ? 'Everyone is set.'
                : `${plural(unset, 'person has', 'people have')} no Discord name set.`}
            </p>
          )}
          <table className="who-is">
            <thead>
              <tr>
                <th scope="col">In the planner</th>
                <th scope="col">Character</th>
                <th scope="col">Discord</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.name}</th>
                  <td>{p.character ?? <span className="muted">–</span>}</td>
                  <td>
                    <Discord
                      row={p}
                      members={view.members}
                      busy={busy}
                      onPick={(choice) => save(p.id, choice)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
