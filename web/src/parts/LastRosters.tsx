import { comparePeople, type EarlierRosters, type Signup } from '@raid/shared';
import { Fragment, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { raidDate } from '../format.ts';

function Names({ label, people }: { label: string; people: Signup[] }) {
  if (people.length === 0) return null;
  return (
    <p>
      <strong>{label}:</strong>{' '}
      {people.map((p, i) => (
        <Fragment key={p.id}>
          {i > 0 && ', '}
          <span className={`name ${p.className?.toLowerCase() ?? 'unknown'}`}>{p.name}</span>
        </Fragment>
      ))}
    </p>
  );
}

/** The rosters of the last nights, as their Discord pictures, and who differs from now. */
export function LastRosters(props: { nightId: string; signups: Signup[]; onClose: () => void }) {
  const { nightId, signups, onClose } = props;
  const [nights, setNights] = useState<EarlierRosters[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api<EarlierRosters[]>('GET', `nights/${nightId}/earlier`).then(
      (found) => current && setNights(found),
      (problem) => current && setError(messageOf(problem)),
    );
    return () => {
      current = false;
    };
  }, [nightId]);

  // The newest night comes first here, so a name or spec that changed shows as it was last.
  const earlier = [...(nights ?? [])].reverse().flatMap((n) => n.people);
  const { missing, added } = comparePeople(earlier, signups);
  return (
    <section className="panel stack" aria-label="Last rosters">
      <div className="top">
        <h2>Last rosters</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      {!nights && <p role={error ? 'alert' : 'status'}>{error || 'Drawing the last rosters…'}</p>}
      {nights?.length === 0 && <p>No earlier night has saved rosters any more.</p>}
      {nights && nights.length > 0 && (
        <>
          <div className="last-rosters">
            {nights.map((n) => (
              <div key={n.id}>
                <h3>
                  <a href={`/night/${n.id}`} target="_blank" rel="noreferrer" title={n.title}>
                    {raidDate(n.startTime)}
                  </a>
                </h3>
                {n.png ? (
                  <img src={`data:image/png;base64,${n.png}`} alt={n.words} />
                ) : (
                  <p className="warn">
                    This picture could not be drawn. Select the date to open the night.
                  </p>
                )}
              </div>
            ))}
          </div>
          <Names label="On those rosters, not coming now" people={missing} />
          <Names label="New since then" people={added} />
        </>
      )}
    </section>
  );
}
