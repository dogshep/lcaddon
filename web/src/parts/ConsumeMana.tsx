import { type ConsumeReport, MANA_KINDS, type ManaCounts, type ManaKind } from '@raid/shared';
import { useState } from 'react';
import { type Sort, SortTitle } from './AttendanceParts.tsx';

type Use = ManaCounts[ManaKind];
type SortBy = 'name' | ManaKind | 'Total';

const sumOf = (counts: ManaCounts): Use => {
  const uses = Object.values(counts);
  return {
    boss: uses.reduce((sum, x) => sum + x.boss, 0),
    trash: uses.reduce((sum, x) => sum + x.trash, 0),
  };
};
const countOf = (counts: ManaCounts, column: ManaKind | 'Total') =>
  column === 'Total' ? sumOf(counts) : counts[column];
const COLUMNS = [...MANA_KINDS, 'Total'] as const;

/** Every mana potion and rune of the raid, on bosses and on trash. */
export function ConsumeMana({ report, officer }: { report: ConsumeReport; officer: boolean }) {
  const { mana } = report;
  const [{ by, down }, setSort] = useState<Sort<SortBy>>({ by: 'name', down: false });
  if (!mana) {
    if (!officer) return null;
    return (
      <p className="muted">
        Mana potions and runes weren’t counted when this log was read. Read it again to see them.
      </p>
    );
  }
  const rows = [...mana.raiders].sort((a, b) => {
    const names = a.name.localeCompare(b.name);
    if (by === 'name') return down ? -names : names;
    const [x, y] = [countOf(a.counts, by), countOf(b.counts, by)];
    const more = x.boss + x.trash - (y.boss + y.trash);
    return (down ? -more : more) || names;
  });
  const sum = sumOf(mana.all);
  const cells = (counts: ManaCounts) =>
    COLUMNS.map((column) => {
      const { boss, trash } = countOf(counts, column);
      return (
        <td key={column} className="count">
          <span className="unit">{column} </span>
          <span className={boss + trash === 0 ? 'muted' : undefined}>
            {boss}
            {trash > 0 && ` (${trash})`}
          </span>
        </td>
      );
    });
  return (
    <details className="mana">
      <summary>
        Mana potions and runes: {sum.boss} on bosses ({sum.trash} on trash)
      </summary>
      <p className="muted">
        Bosses first, wipes included, then trash in parentheses.
        {mana.partial &&
          ' One log was read without them, so it isn’t in these totals until it is read again.'}
      </p>
      <table>
        <thead>
          <tr>
            <SortTitle by="name" text sort={{ by, down }} onSort={setSort}>
              Name
            </SortTitle>
            {COLUMNS.map((column) => (
              <SortTitle key={column} by={column} sort={{ by, down }} onSort={setSort}>
                {column}
              </SortTitle>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, className, counts }) => (
            <tr key={name}>
              <th scope="row" className={className.toLowerCase() || undefined}>
                {name}
              </th>
              {cells(counts)}
            </tr>
          ))}
          <tr>
            <th scope="row">Whole raid</th>
            {cells(mana.all)}
          </tr>
        </tbody>
      </table>
    </details>
  );
}
