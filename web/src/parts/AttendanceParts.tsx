import { type AttendancePlayer, type AttendanceView, type Attended, shortDate } from '@raid/shared';
import { type ReactNode, useState } from 'react';
import { raidDate } from '../format.ts';

const RESULTS: Record<Attended, { word: string; letter: string }> = {
  raided: { word: 'Raided', letter: '' },
  benched: { word: 'Benched', letter: 'B' },
  absent: { word: 'Absent', letter: 'A' },
  excused: { word: 'Excused', letter: 'E' },
};

/** What goes in a colored cell: a letter for those who can't tell the colors apart. */
export function Mark({ result }: { result: Attended | undefined }) {
  const { word, letter } = result ? RESULTS[result] : { word: 'Not counted', letter: '' };
  return (
    <>
      <span aria-hidden="true">{letter}</span>
      <span className="hidden">{word}</span>
    </>
  );
}

export interface Sort<By extends string> {
  by: By;
  down: boolean;
}

/** A column title that sorts. Names start at A, and everything else with the most or the newest. */
export function SortTitle<By extends string>(props: {
  by: By;
  sort: Sort<By>;
  onSort: (sort: Sort<By>) => void;
  /** Sorts from A to Z first. */
  text?: boolean;
  children: ReactNode;
}) {
  const { by, sort, onSort, text = false, children } = props;
  const on = sort.by === by;
  return (
    <th scope="col" aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined}>
      <button
        type="button"
        className={on ? 'sort on' : 'sort'}
        onClick={() => onSort({ by, down: on ? !sort.down : !text })}
      >
        {children}
        {on && <span aria-hidden="true">{sort.down ? ' ▼' : ' ▲'}</span>}
      </button>
    </th>
  );
}

/** Saves or takes back one excuse. Says whether it worked. */
export type Excuse = (night: string, person: string, reason: string | null) => Promise<boolean>;

/** One night of the list: what happened, and excusing it. */
function Reason(props: {
  player: AttendancePlayer;
  night: AttendanceView['nights'][number];
  busy: boolean;
  onExcuse: Excuse;
}) {
  const { player, night, busy, onExcuse } = props;
  const [reason, setReason] = useState<string | null>(null);
  const found = player.nights[night.id];
  const day = shortDate(night.startTime);
  const excusable = night.counts && (!found || found.result === 'absent');
  return (
    <li className="reason">
      <a href={`/night/${night.id}`}>{day}</a>
      <span>
        {found?.why ?? 'Nothing recorded'}{' '}
        {found?.excuse && (
          <button
            type="button"
            className="link"
            disabled={busy}
            aria-label={`Remove excuse for ${day}`}
            onClick={() => onExcuse(night.id, found.excuse ?? '', null)}
          >
            Remove excuse
          </button>
        )}
        {excusable && reason === null && (
          <button
            type="button"
            className="link"
            aria-label={`Excuse ${day}`}
            onClick={() => setReason('')}
          >
            Excuse
          </button>
        )}
      </span>
      {excusable && reason !== null && (
        <form
          className="row excuse-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onExcuse(night.id, player.id, reason)) setReason(null);
          }}
        >
          <input
            aria-label="Reason (optional)"
            placeholder="Reason (optional)"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <button type="submit" disabled={busy}>
            Save
          </button>
          <button type="button" className="quiet" onClick={() => setReason(null)}>
            Cancel
          </button>
        </form>
      )}
    </li>
  );
}

/** Each of these nights that says something about the player, or could be excused. */
export function Reasons(props: {
  player: AttendancePlayer;
  nights: AttendanceView['nights'];
  columns: number;
  busy: boolean;
  onExcuse: Excuse;
}) {
  const { player, nights, columns, busy, onExcuse } = props;
  return (
    <tr className="reasons">
      <td colSpan={columns}>
        <ul>
          {nights
            .filter((n) => n.counts || player.nights[n.id])
            .map((n) => (
              <Reason key={n.id} player={player} night={n} busy={busy} onExcuse={onExcuse} />
            ))}
        </ul>
      </td>
    </tr>
  );
}

export function Unfinished({ nights: unfinished }: { nights: AttendanceView['unfinished'] }) {
  if (unfinished.length === 0) return null;
  return (
    <div>
      <p className="warn">
        {unfinished.length === 1 ? 'This night isn’t' : 'These nights aren’t'} finished, so{' '}
        {unfinished.length === 1 ? 'it isn’t' : 'they aren’t'} counted yet:
      </p>
      <ul>
        {unfinished.map((n) => (
          <li key={n.id}>
            <a href={`/night/${n.id}`}>
              {n.title}, {raidDate(n.startTime)}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
