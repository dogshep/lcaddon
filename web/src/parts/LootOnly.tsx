import type { KnownPerson, NightView } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { raidDate } from '../format.ts';
import { Loot } from './Loot.tsx';
import { HomeLink } from './NightHeader.tsx';
import type { Send } from './Tools.tsx';

/** Nobody signed up, so the winners are looked for among everyone the planner knows. */
const withKnown = (view: NightView, known: KnownPerson[]): NightView => ({
  ...view,
  gone: known.map(({ character: _, ...p }, order) => ({
    ...p,
    role: null,
    status: 'going',
    order,
  })),
  characters: Object.fromEntries(known.flatMap((p) => (p.character ? [[p.id, p.character]] : []))),
});

/** The page for the loot of a raid that nobody planned. */
export function LootOnly(props: {
  view: NightView;
  now: number;
  error: string;
  send: Send;
  pasting: boolean;
  onPasting: (open: boolean) => void;
}) {
  const { view, now, error, send, pasting, onPasting } = props;
  const { night, officer } = view;
  const isOfficer = officer !== null;
  const [known, setKnown] = useState<KnownPerson[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    // Without this list, winners can still be saved by their character's name.
    if (isOfficer) api<KnownPerson[]>('GET', 'people').then(setKnown, () => setKnown([]));
  }, [isOfficer]);

  return (
    <main className="narrow">
      <HomeLink />
      <h1>
        {night.title}, {raidDate(night.startTime)}
      </h1>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {officer?.google?.error && (
        <p className="problem" role="status">
          This loot is not up to date in the Google Sheet. {officer.google.error}.{' '}
          <button
            type="button"
            className="link"
            onClick={() => send('POST', `nights/${night.id}/google-sheet`, {})}
          >
            Try again
          </button>
        </p>
      )}
      {isOfficer && !known ? (
        <p className="muted">Loading…</p>
      ) : (
        <Loot
          view={withKnown(view, known ?? [])}
          now={now}
          send={send}
          pasting={pasting}
          onPasting={onPasting}
        />
      )}
      {isOfficer && (
        <div className="row">
          <a href="/loot">All loot</a>
          {deleting ? (
            <>
              <span>Delete this and its loot? It can't be undone.</span>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  if (await send('DELETE', `nights/${night.id}`, undefined))
                    location.href = '/loot';
                }}
              >
                Delete
              </button>
              <button type="button" className="quiet" onClick={() => setDeleting(false)}>
                Keep
              </button>
            </>
          ) : (
            <button type="button" className="quiet" onClick={() => setDeleting(true)}>
              Delete this record
            </button>
          )}
        </div>
      )}
    </main>
  );
}
