import {
  findReserves,
  isImportant,
  type Raid,
  type ReserveRow,
  type Reserver,
  type ReserveSort,
  sortReserves,
} from '@raid/shared';
import { useState } from 'react';
import { ago } from '../format.ts';
import { ArmoryLink } from './ArmoryLink.tsx';

const FIRST = 10;

interface Column {
  by: string;
  title: string;
  people: (row: ReserveRow) => Reserver[];
}

function columnsFor(rows: ReserveRow[], raids: Raid[], split: boolean): Column[] {
  const outside = (title: string) => ({
    by: 'outside',
    title,
    people: (row: ReserveRow) => row.outside,
  });
  if (!split) return [outside('Reserved by')];
  return [
    ...raids
      .filter((raid) => raid.sheetId)
      .map((raid) => ({
        by: raid.id,
        title: raid.name,
        people: (row: ReserveRow) => row.raids[raid.id] ?? [],
      })),
    ...(rows.some((row) => row.outside.length > 0) ? [outside('Not in a raid')] : []),
  ];
}

/** Every reserved item and who wants it, following the rosters on screen. */
export function ReservesTable(props: {
  rows: ReserveRow[];
  raids: Raid[];
  /** Someone is on the rosters on screen. */
  split: boolean;
  /** When the sheets were last read, or null if one never was. */
  readAt: string | null;
  finished: boolean;
  /** Parts of item names the split spreads first, such as tier pieces. */
  importantItems: string[];
  now: number;
  armoryOf: (person: Reserver) => string;
}) {
  const { rows, raids, split, readAt, finished, importantItems, now, armoryOf } = props;
  const [find, setFind] = useState('');
  const [chosen, setChosen] = useState<ReserveSort>({ by: 'total', down: true });
  const [all, setAll] = useState(false);

  const columns = columnsFor(rows, raids, split);
  // The column someone sorted by can disappear, for example when the last person gets a spot.
  const sort =
    ['item', 'total'].includes(chosen.by) || columns.some((c) => c.by === chosen.by)
      ? chosen
      : { by: 'total', down: true };
  const searching = find.trim() !== '';
  const matching = sortReserves(findReserves(rows, find), sort);
  const shown = searching || all ? matching : matching.slice(0, FIRST);

  const title = (by: string, text: string, className?: string) => {
    const on = sort.by === by;
    return (
      <th
        key={by}
        scope="col"
        className={className}
        aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined}
      >
        <button
          type="button"
          className={on ? 'sort on' : 'sort'}
          onClick={() => setChosen({ by, down: on ? !sort.down : by !== 'item' })}
        >
          {text}
          {on && <span aria-hidden="true">{sort.down ? ' ▼' : ' ▲'}</span>}
        </button>
      </th>
    );
  };

  return (
    <section className="panel reserves" aria-label="Soft reserves">
      <div className="top">
        <div>
          <h2>Soft reserves</h2>
          <p className="muted">
            {!raids.some((raid) => raid.sheetId)
              ? 'This night has no softres.it sheet.'
              : finished
                ? 'As they were when this night was finished.'
                : !readAt
                  ? 'The softres.it sheet has not been read yet.'
                  : `${rows.length === 0 ? 'Nobody has reserved anything yet. ' : ''}Reserves read ${ago(readAt, now)}.`}
          </p>
        </div>
        {rows.length > 0 && (
          <label>
            Find an item
            <input
              type="search"
              value={find}
              placeholder="Type part of its name"
              onChange={(e) => setFind(e.target.value)}
            />
          </label>
        )}
      </div>
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              {title('item', 'Item')}
              {title('total', 'Reserves', 'total')}
              {columns.map((c) => title(c.by, c.title))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.itemId}>
                <td>
                  <strong>{row.item}</strong>
                  {isImportant(row.item, importantItems) && (
                    <span className="tag">Spread first </span>
                  )}
                  <span className="muted boss">{row.boss}</span>
                </td>
                <td className="total">{row.total}</td>
                {columns.map((c) => {
                  const people = c.people(row);
                  return (
                    <td key={c.by} className={people.length > 0 ? 'place' : 'place none'}>
                      {people.length > 0 && (
                        <>
                          <span className="where">{c.title}</span>
                          <span className="who">
                            <b className={people.length > 1 ? 'need' : 'muted'}>{people.length}</b>
                            <span>
                              {people.map((p, i) => (
                                <span key={p.id}>
                                  {i > 0 && ', '}
                                  <ArmoryLink
                                    className={`name ${p.className?.toLowerCase() ?? 'unknown'}`}
                                    href={armoryOf(p)}
                                  >
                                    {p.name}
                                  </ArmoryLink>
                                </span>
                              ))}
                            </span>
                          </span>
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {searching && matching.length === 0 && rows.length > 0 && (
        <p role="status">Nobody reserved an item called “{find.trim()}”.</p>
      )}
      {!searching && rows.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)}>
          {all ? `Show the first ${FIRST}` : `Show all ${rows.length} items`}
        </button>
      )}
    </section>
  );
}
