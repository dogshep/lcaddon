import { type AttendancePlayer, type AttendanceView, type Attended, shortDate } from '@raid/shared';
import type { ReactNode } from 'react';
import { raidDate } from '../format.ts';

export const RESULTS: Record<Attended, { word: string; mark: string }> = {
  raided: { word: 'Raided', mark: '✓' },
  benched: { word: 'Benched', mark: 'B' },
  absent: { word: 'Absent', mark: 'A' },
};
export const KINDS = Object.keys(RESULTS) as Attended[];

export function Mark({ result }: { result: Attended | undefined }) {
  if (!result) {
    return (
      <span className="attended">
        <span aria-hidden="true">–</span>
        <span className="hidden">Not counted</span>
      </span>
    );
  }
  const { word, mark } = RESULTS[result];
  return (
    <span className={`attended ${result}`}>
      <span className="mark" aria-hidden="true">
        {mark}
      </span>
      <span className="word">{word}</span>
    </span>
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

/** Each of these nights that says something about the player, and why. */
export function Reasons(props: {
  player: AttendancePlayer;
  nights: AttendanceView['nights'];
  columns: number;
}) {
  const { player, nights, columns } = props;
  return (
    <tr className="reasons">
      <td colSpan={columns}>
        <ul>
          {nights
            .filter((n) => player.nights[n.id])
            .map((n) => (
              <li key={n.id} className="reason">
                <a href={`/night/${n.id}`}>{shortDate(n.startTime)}</a>
                <span>{player.nights[n.id]?.why}</span>
              </li>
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
