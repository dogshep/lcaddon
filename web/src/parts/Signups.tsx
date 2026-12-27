import type { MatchResult, Person } from '@raid/shared';
import { plural } from '../format.ts';
import { PersonLine } from './RaidCard.tsx';

interface Props {
  signups: Person[];
  /** One result for each softres.it sheet used tonight. */
  sheets: { id: string; result: MatchResult }[];
  found: string | null;
  onPick?: (id: string) => void;
  onMatch?: (person: string, character: string) => void;
}

export function Signups({ signups, sheets, found, onPick, onMatch }: Props) {
  const reservesOf = (id: string) =>
    sheets.flatMap(({ result }) => result.people.find((p) => p.id === id)?.reserves ?? []);
  const coming = signups.filter((p) => p.status !== 'absent');
  const without = coming.filter((p) => reservesOf(p.id).length === 0);
  const unmatched = sheets.flatMap(({ id, result }) =>
    result.unmatched.map((u) => ({ ...u, key: `${id}/${u.character}` })),
  );
  return (
    <section className="panel">
      <h2>Signups and reserves</h2>
      <p className="muted">
        {plural(coming.length, 'person', 'people')} signed up.
        {sheets.length > 0 && without.length > 0 && ` ${without.length} without reserves.`}
      </p>
      {unmatched.length > 0 && (
        <div className="unmatched">
          <h3>Reserved but not signed up</h3>
          <ul>
            {unmatched.map((u) => (
              <li key={u.key}>
                <span className={`name ${u.className.toLowerCase()}`}>{u.character}</span>
                <span className="muted">{u.reserves.map((r) => r.item).join(', ')}</span>
                {onMatch && (
                  <select
                    aria-label={`Who is ${u.character}?`}
                    value=""
                    onChange={(e) => onMatch(e.target.value, u.character)}
                  >
                    <option value="">Who is this?</option>
                    {without.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="signups">
        {signups.map((p) => {
          const reserves = reservesOf(p.id);
          return (
            <li key={p.id} className={p.id === found ? 'found' : undefined}>
              {onPick ? (
                <button type="button" className="slot" onClick={() => onPick(p.id)}>
                  <PersonLine person={p} />
                </button>
              ) : (
                <div className="slot">
                  <PersonLine person={p} />
                </div>
              )}
              <span className={reserves.length ? undefined : 'muted'}>
                {reserves.map((r) => r.item).join(', ') || (sheets.length > 0 && 'No reserves')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
