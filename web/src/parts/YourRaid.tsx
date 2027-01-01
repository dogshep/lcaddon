import { MS_OS_LINE, type Person, type Raid, type Reserve } from '@raid/shared';
import type { ReactNode } from 'react';
import { before, raidTime } from '../format.ts';

/** One raid a person is in, or null when they have no spot. */
export interface TheirRaid {
  raid: Raid | null;
  reserves: Reserve[];
  jobs: string[];
}

/** The count includes the person themselves. */
function rivals(count: number, raid: Raid | null) {
  const where = raid ? ` in ${raid.name}` : '';
  if (count <= 1) return `nobody else${where} wants it`;
  return count === 2 ? `1 other${where} wants it` : `${count - 1} others${where} want it`;
}

/** A person's own night: where they are, what they reserved and what their jobs are. */
export function YourRaid(props: {
  person: Person;
  where: string;
  raids: TheirRaid[];
  /** Loot goes by rolls, so nobody has reserves. */
  msOs: boolean;
  /** How many people want an item, in one raid or on the whole night. */
  wantedBy: (itemId: number, raid: Raid | null) => number;
  /** Other people the search fits. */
  others: Person[];
  onOther: (id: string) => void;
  /** Whether this browser knows them as its owner. Null for officers, who are not asked. */
  you: boolean | null;
  onYou: (you: boolean) => void;
  onClose: () => void;
  age: ReactNode;
  finished: boolean;
}) {
  const { person, where, raids, msOs, wantedBy, others, onOther, you, onYou, onClose, age } = props;
  return (
    <section className="panel stack" aria-label={you ? 'Your raid' : `Raid of ${person.name}`}>
      <div className="top">
        <h2>{you ? 'Your raid' : person.name}</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <p>
        <strong>{person.name}</strong>: {where}.
      </p>
      {!props.finished &&
        raids.map(
          ({ raid }) =>
            raid && (
              <p key={raid.id}>
                {raids.length > 1 && `${raid.name}: `}Invites start about{' '}
                {raidTime(before(raid.startTime, 20))}. Whisper your raid leader “inv”, or wait for
                the mass invite. Be online by {raidTime(before(raid.startTime, 10))}.{' '}
                <a href="/help#raid-night">More about invites</a>
              </p>
            ),
        )}
      {others.length > 0 && (
        <div className="row">
          <span>Or did you mean</span>
          {others.map((p) => (
            <button key={p.id} type="button" onClick={() => onOther(p.id)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      {you === false && (
        <p>
          <button type="button" className="main" onClick={() => onYou(true)}>
            This is me
          </button>{' '}
          <span className="muted">Every raid night on this device then starts with your raid.</span>
        </p>
      )}
      {raids.map(({ raid, reserves, jobs }) => (
        <div key={raid?.id ?? ''}>
          {msOs ? (
            <p>{MS_OS_LINE}.</p>
          ) : (
            <h3>{raids.length > 1 && raid ? `Reserves in ${raid.name}` : 'Reserves'}</h3>
          )}
          {!msOs && reserves.length === 0 && <p className="muted">No reserves.</p>}
          <ul>
            {reserves.map((r) => (
              <li key={r.itemId}>
                {r.item} <span className="muted">({rivals(wantedBy(r.itemId, raid), raid)})</span>
              </li>
            ))}
          </ul>
          {jobs.length > 0 && (
            <>
              <h3>{raids.length > 1 && raid ? `Boss jobs in ${raid.name}` : 'Boss jobs'}</h3>
              <ul>
                {jobs.map((job) => (
                  <li key={job}>{job}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      ))}
      <p className="muted">{age}</p>
      {you && (
        <button type="button" className="quiet start" onClick={() => onYou(false)}>
          Not you?
        </button>
      )}
    </section>
  );
}
