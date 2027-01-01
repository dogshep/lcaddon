import { type AttendancePlayer, type AttendanceView, type Attended, shortDate } from '@raid/shared';
import type { ReactNode } from 'react';
import { raidDate } from '../format.ts';

const RESULTS: Record<Attended, { word: string; letter: string }> = {
  raided: { word: 'Raided', letter: '' },
  benched: { word: 'Benched', letter: 'B' },
  absent: { word: 'Absent', letter: 'A' },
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
