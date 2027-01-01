import type { Role, TenManPerson, TenManView } from '@raid/shared';
import { plural, shortDay } from '../format.ts';

const word = (role: Role) => (role === 'tank' || role === 'healer' ? role : 'damage');

function People({ people }: { people: TenManPerson[] }) {
  return (
    <ul>
      {people.map((p) => (
        <li key={p.id}>
          <span className={`name ${p.className?.toLowerCase() ?? 'unknown'}`}>{p.name}</span>{' '}
          <span className="muted">
            {p.role && `${word(p.role)}, `}signed up {p.starts.map(shortDay).join(', ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Who signed up for a 10-player raid this week and has no spot, for officers. Closed at first. */
export function TenManWaiting({ tenMan }: { tenMan: TenManView }) {
  const { nights, withRosters, waiting, maybe } = tenMan;
  const count = (role: string) => waiting.filter((p) => p.role && word(p.role) === role).length;
  const roles = [
    plural(count('tank'), 'tank'),
    plural(count('healer'), 'healer'),
    `${count('damage')} damage`,
  ];
  return (
    <details className="missing">
      <summary>
        {waiting.length > 0
          ? `No 10-player spot this week: ${waiting.length}`
          : 'Everyone signed up for a 10-player raid has a spot'}
      </summary>
      <div className="stack">
        <p className="muted">
          {waiting.length > 0 && `${roles.join(', ')}. `}Rosters saved for {withRosters} of{' '}
          {plural(nights, '10-player night')} this week.
        </p>
        {waiting.length > 0 && <People people={waiting} />}
        {maybe.length > 0 && (
          <>
            <h3>Only tentative or bench ({maybe.length})</h3>
            <People people={maybe} />
          </>
        )}
      </div>
    </details>
  );
}
