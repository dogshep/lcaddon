import {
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
  /** The rows that fit the search, or null when nobody is searching. */
  found: ReserveRow[] | null;
  raids: Raid[];
  /** Loot goes by rolls, so there is nothing to reserve. */
  msOs: boolean;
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
  const { rows, found, raids, msOs, split, readAt, finished, importantItems, now, armoryOf } =
    props;
  const [chosen, setChosen] = useState<ReserveSort>({ by: 'total', down: true });
  const [all, setAll] = useState(false);

  const columns = columnsFor(rows, raids, split);
  // The column someone sorted by can disappear, for example when the last person gets a spot.
  const sort =
    ['item', 'total'].includes(chosen.by) || columns.some((c) => c.by === chosen.by)
      ? chosen
      : { by: 'total', down: true };
  const searching = found !== null;
  const matching = sortReserves(found ?? rows, sort);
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
          <span className="arrow" aria-hidden="true">
            {on ? (sort.down ? '▼' : '▲') : '⇅'}
          </span>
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
            {msOs
              ? 'Loot goes by MS > OS on this night, so there are no reserves.'
              : !raids.some((raid) => raid.sheetId)
                ? 'This night has no softres.it sheet.'
                : finished
                  ? 'As they were when this night was finished.'
                  : !readAt
                    ? 'The softres.it sheet has not been read yet.'
                    : `${rows.length === 0 ? 'Nobody has reserved anything yet. ' : ''}Reserves updated ${ago(readAt, now)}.`}
          </p>
        </div>
      </div>
      {rows.length > 0 && <p className="sort-by">Sort by</p>}
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              {title('item', 'Item name')}
              {title('total', 'Number of reserves', 'total')}
              {split ? (
                columns.map((c) => title(c.by, c.title))
              ) : (
                // Its order would be the same as by number of reserves.
                <th scope="col" className="no-sort">
                  Reserved by
                </th>
              )}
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
        <p role="status">No reserve fits the search.</p>
      )}
      {!searching && rows.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)}>
          {all ? `Show the first ${FIRST}` : `Show all ${rows.length} items`}
        </button>
      )}
    </section>
  );
}
