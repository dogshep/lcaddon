import type { Person, RosterDiff } from '@raid/shared';
import { Fragment } from 'react';

/** What splitting again changed, so an officer does not have to compare the raids by eye. */
export function SplitChanges(props: { changes: RosterDiff; people: Map<string, Person> }) {
  const { moves, regrouped } = props.changes;
  const groups = new Map<string, string[]>();
  const order = [
    ...moves.filter((m) => m.left.length > 0 && m.joined.length > 0),
    ...moves.filter((m) => m.left.length === 0),
    ...moves.filter((m) => m.joined.length === 0),
  ];
  for (const { id, left, joined } of order) {
    const from = left.join(' and ');
    const to = joined.join(' and ');
    const change = !from ? `Added to ${to}` : !to ? `Out of ${from}` : `${from} to ${to}`;
    groups.set(change, [...(groups.get(change) ?? []), id]);
  }
  return (
    <section className="panel" aria-label="What this split changed">
      <h2>What this split changed</h2>
      <ul>
        {[...groups].map(([change, ids]) => (
          <li key={change}>
            <strong>{change}:</strong>{' '}
            {ids.map((id, i) => {
              const person = props.people.get(id);
              return (
                <Fragment key={id}>
                  {i > 0 && ', '}
                  <span className={`name ${person?.className?.toLowerCase() ?? 'unknown'}`}>
                    {person?.name ?? 'Someone who left'}
                  </span>
                </Fragment>
              );
            })}
          </li>
        ))}
      </ul>
      <p className="muted">
        {moves.length > 0 ? 'Everyone else stays in their raid.' : 'Everyone stays in their raid.'}
        {regrouped.length > 0 &&
          ` Groups changed in ${regrouped.map((r) => r.name).join(' and ')}.`}
      </p>
    </section>
  );
}
