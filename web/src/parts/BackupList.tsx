import type { Raid, Shortage } from '@raid/shared';
import type { Send } from './Tools.tsx';

const names = (list: string[]) => list.join(', ');

/** Who could fill the tanks and healers a raid is missing, or play damage where it has too many. An officer picks, or ignores it. */
export function BackupList(props: {
  nightId: string;
  raid: Raid;
  shortages: Shortage[];
  busy: boolean;
  send: Send;
}) {
  const { nightId, raid, shortages, busy, send } = props;
  return shortages.map(({ role, short, away, ready, switches }) => (
    <section key={role} className="backups" aria-label={`Who could ${verb(role)} in ${raid.name}`}>
      <h3>
        {raid.name}: who could {verb(role)} ({short}{' '}
        {role === 'damage' ? `spare healer${short === 1 ? '' : 's'}` : 'needed'})
      </h3>
      {away.length > 0 && <p className="muted">Not coming: {names(away)}</p>}
      {ready.length > 0 && (
        <p>
          Already {role}s, and could be moved here:{' '}
          {names(
            ready.map(({ person, from }) => `${person.name} (${from?.name ?? 'not in a raid'})`),
          )}
        </p>
      )}
      {switches.length > 0 ? (
        <ul>
          {switches.map(({ person, to, from, loses }) => (
            <li key={`${person.id}/${to.spec}`}>
              <span>
                <span className={`name ${person.className?.toLowerCase() ?? 'unknown'}`}>
                  {person.name}
                </span>{' '}
                <span className="muted">
                  {person.spec} {person.className}, can play {to.spec}.
                  {from?.id !== raid.id &&
                    ` ${from ? `In ${from.name}` : 'Not in a raid'}, so move them here after switching.`}
                </span>
                {person.status === 'tentative' && <span className="tag"> Maybe</span>}
                {person.status === 'late' && <span className="tag"> Late</span>}
                {from && loses.length > 0 && (
                  <span className="warn">
                    {' '}
                    {from.name} would lose {names(loses.map((b) => b.name))}.
                  </span>
                )}
              </span>
              <button
                type="button"
                aria-label={`Switch ${person.name} to ${to.spec}`}
                disabled={busy}
                onClick={() =>
                  send('PATCH', `nights/${nightId}/signups/${person.id}`, {
                    className: to.className,
                    spec: to.spec,
                  })
                }
              >
                Switch
              </button>
            </li>
          ))}
        </ul>
      ) : (
        ready.length === 0 && (
          <p className="muted">
            Nobody marked as a backup can fill in. Select a person to mark what else they can play.
          </p>
        )
      )}
    </section>
  ));
}

const verb = (role: Shortage['role']) =>
  role === 'tank' ? 'tank' : role === 'healer' ? 'heal' : 'play damage';
