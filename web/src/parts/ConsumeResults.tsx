import {
  ALL_SPECS,
  type CheckedFight,
  type CheckedRaider,
  CONSUME_COLUMNS,
  type ConsumeCheck,
  type ConsumeColumn,
  type ConsumeGap,
  type ConsumeKind,
  type ConsumeNight,
  type ConsumeReport,
  consumesFor,
  type SavedLogs,
  type SpecConsumes,
} from '@raid/shared';
import { Fragment, type ReactNode, useState } from 'react';
import { calendarDate, plural } from '../format.ts';
import { type Sort, SortTitle } from './AttendanceParts.tsx';
import { AnyOf } from './ConsumeItems.tsx';
import type { LogChange } from './ConsumeLinks.tsx';

/** What would have counted. Any food does, so its items are only the best ones. */
function Wanted({ kind, items }: { kind: ConsumeKind; items: string[] }) {
  if (items.length === 0) return <>Any {kind}</>;
  return (
    <>
      {kind === 'food' && 'Any food, best is '}
      <AnyOf names={items} />
    </>
  );
}

function GapList({ gaps, wipes }: { gaps: ConsumeGap[]; wipes: boolean }) {
  return (
    <ul className="gaps">
      {gaps.map((gap) => (
        <li key={gap.name}>
          <strong>{gap.name}</strong>
          {gap.wants.map(({ items, people }) => (
            <div key={items.join()} className="want">
              <div>
                <Wanted kind={gap.kind} items={items} />
              </div>
              <div>
                {people.map((p, i) => (
                  <Fragment key={p.name}>
                    {i > 0 && ', '}
                    <span className={p.className.toLowerCase()}>{p.name}</span>{' '}
                    <span className="muted">
                      ({wipes ? plural(p.bosses, 'pull') : plural(p.bosses, 'boss', 'bosses')})
                    </span>
                  </Fragment>
                ))}
              </div>
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** What stands out, before the table with everyone. */
export function ConsumeGaps(props: { report: ConsumeReport; wipes: boolean }) {
  const { required, easy } = props.report;
  return (
    <div className="side-by-side">
      <section className="panel stack">
        <h2>Missing: required</h2>
        {required.length > 0 ? (
          <GapList gaps={required} wipes={props.wipes} />
        ) : (
          <p>Nobody was missing a flask, food or main elixir that the log records.</p>
        )}
      </section>
      <section className="panel stack">
        <h2>Missing: easy wins</h2>
        {easy.length > 0 ? (
          <GapList gaps={easy} wipes={props.wipes} />
        ) : (
          <p>Nothing the log records.</p>
        )}
      </section>
    </div>
  );
}

const share = (raider: CheckedRaider, column: ConsumeColumn) => {
  const count = raider.counts[column];
  return count ? count.had / count.of : null;
};

type SortBy = 'name' | ConsumeColumn;

export function ConsumeTable(props: {
  report: ConsumeReport;
  night: ConsumeNight;
  onSave: (change: LogChange) => Promise<SavedLogs | null>;
}) {
  const { report, night, onSave } = props;
  const [sort, setSort] = useState<Sort<SortBy>>({ by: 'name', down: false });
  const [open, setOpen] = useState<string | null>(null);
  const { by, down } = sort;
  const rows = [...report.raiders].sort((a, b) => {
    const names = a.name.localeCompare(b.name);
    if (by === 'name') return down ? -names : names;
    const [x, y] = [share(a, by), share(b, by)];
    // What the log can't tell stays at the end either way.
    if (x === null || y === null) return Number(x === null) - Number(y === null) || names;
    return (down ? y - x : x - y) || names;
  });
  return (
    <>
      <table>
        <thead>
          <tr>
            <SortTitle by="name" text sort={sort} onSort={setSort}>
              Name
            </SortTitle>
            {CONSUME_COLUMNS.map((column) => (
              <SortTitle key={column} by={column} text sort={sort} onSort={setSort}>
                {column}
              </SortTitle>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((raider) => (
            <Fragment key={raider.name}>
              <tr>
                <th scope="row">
                  <button
                    type="button"
                    className={`link name ${raider.className.toLowerCase() || 'unknown'}`}
                    aria-expanded={open === raider.name}
                    onClick={() => setOpen(open === raider.name ? null : raider.name)}
                  >
                    {raider.name}
                  </button>{' '}
                  <span className="muted">{raider.spec ?? 'Spec not known'}</span>
                </th>
                {CONSUME_COLUMNS.map((column) => (
                  <td key={column} className="count">
                    <span className="unit">{column} </span>
                    <Count count={raider.counts[column]} noSpec={raider.spec === null} />
                  </td>
                ))}
              </tr>
              {open === raider.name && (
                <tr className="reasons">
                  <td colSpan={CONSUME_COLUMNS.length + 1}>
                    <Details raider={raider} night={night} onSave={onSave} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="muted">
        Select a name to see each boss and the spec’s list. Elixirs count when all main elixirs were
        there. “Not in log” means this log can’t tell, so it isn’t counted as missing. Only bosses a
        raider was in count for them.
      </p>
    </>
  );
}

function Count({
  count,
  noSpec,
}: {
  count: CheckedRaider['counts'][ConsumeColumn];
  noSpec: boolean;
}) {
  if (!count) return <span className="muted">{noSpec ? '–' : 'Not in log'}</span>;
  const words = `${count.had} of ${count.of}`;
  return count.had < count.of ? <strong className="short">{words}</strong> : <span>{words}</span>;
}

/** What to say after what they had. */
const remark = ({ kind, result }: ConsumeCheck) => {
  if (result === 'late' && kind !== 'potion') return ' after the pull';
  if (result === 'other') return ' (not on the list)';
  if (result === 'useless') return ' (its bonus doesn’t work in this raid)';
  return '';
};

/** A group's name says little by itself, so what would have counted follows it. */
function Asked({ check }: { check: Pick<ConsumeCheck, 'name' | 'kind' | 'wanted'> }) {
  const { name, kind, wanted } = check;
  if (wanted.length === 1 && wanted[0] === name) return <AnyOf names={wanted} />;
  return (
    <>
      {name}: <Wanted kind={kind} items={wanted} />
    </>
  );
}

function Boss({ fight, reports }: { fight: CheckedFight; reports: number }) {
  const { checks, also } = fight;
  const names = (result: ConsumeCheck['result'], optional = false) =>
    checks.filter((c) => c.result === result && (c.label === 'optional') === optional);
  const had = checks.filter((c) => !['missing', 'unknown'].includes(c.result));
  // Two groups can count the same elixir.
  const used = new Map(
    [
      ...had.map((c) => ({ names: c.had, after: remark(c) })),
      ...also.map((name) => ({ names: [name], after: '' })),
    ].map((x) => [x.names.join() + x.after, x]),
  );
  const asked = (checks: ConsumeCheck[]) => checks.map((c) => <Asked key={c.name} check={c} />);
  const lines: [string, ReactNode[]][] = [
    ['Missing', asked(names('missing'))],
    [
      'Had',
      // One line for all of them, because it is long and says what went well.
      used.size === 0
        ? []
        : [
            [...used].map(([key, { names, after }], i) => (
              <Fragment key={key}>
                {i > 0 && ', '}
                <AnyOf names={names} between=", " />
                {after}
              </Fragment>
            )),
          ],
    ],
    ['Not in this log', asked(names('unknown'))],
    ['Optional, not used', asked(names('missing', true))],
  ];
  return (
    <li>
      <strong>{fight.boss}</strong>
      {!fight.kill && ' (wipe)'}
      {reports > 1 && <span className="muted"> {fight.report}</span>}
      <dl>
        {lines
          .filter(([, list]) => list.length > 0)
          .map(([title, list]) => (
            <div key={title} className={title === 'Missing' ? undefined : 'muted'}>
              <dt>{title}</dt>
              <dd>
                <ul>
                  {list.map((line, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes its order
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
      </dl>
    </li>
  );
}

function SpecList({ spec, list }: { spec: string; list: SpecConsumes }) {
  type Line = Pick<ConsumeCheck, 'name' | 'kind' | 'wanted'>;
  const line = (name: string, kind: ConsumeKind, wanted: string[]): Line => ({
    name,
    kind,
    wanted,
  });
  const groups = (all: SpecConsumes['optional']) => all.map((g) => line(g.name, 'elixir', g.any));
  const lines: [string, Line[]][] = [
    [
      'Required',
      [
        line('Flask', 'flask', list.flask),
        line('Food', 'food', list.food),
        ...groups(list.elixirs),
      ],
    ],
    [
      'Easy wins',
      [
        line('Weapon', 'weapon', list.weapon),
        ...groups(list.second),
        line('Potion', 'potion', list.potion),
      ],
    ],
    ['Optional', groups(list.optional)],
  ];
  return (
    <details>
      <summary>What {spec} should bring</summary>
      {lines.map(([title, items]) => (
        <Fragment key={title}>
          <h3>{title}</h3>
          <ul>
            {items.map((check) => (
              <li key={check.name}>
                <Asked check={check} />
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
      <p className="muted">
        {list.guide ? (
          <>
            The items are from <a href={list.guide}>Wowhead’s guide</a>
            {list.updated && `, updated ${calendarDate(list.updated)}`}. What is required, easy or
            optional is our choice.
          </>
        ) : (
          'Wowhead has no guide for this spec, so this list is our own.'
        )}
      </p>
    </details>
  );
}

function Details(props: {
  raider: CheckedRaider;
  night: ConsumeNight;
  onSave: (change: LogChange) => Promise<SavedLogs | null>;
}) {
  const { raider, night, onSave } = props;
  const [busy, setBusy] = useState(false);
  const list = consumesFor(raider.className, raider.spec);
  const pick = async (spec: string) => {
    const { [raider.name]: _, ...others } = night.picked;
    setBusy(true);
    await onSave({ picked: spec ? { ...others, [raider.name]: spec } : others });
    setBusy(false);
  };
  return (
    <div className="stack">
      {!raider.spec && (
        <p className="warn">
          The log doesn’t say this raider’s spec, so only flask and food are checked.
          {night.officer && ' Pick it here.'}
        </p>
      )}
      {night.officer && (
        <label className="pick-spec">
          Spec
          <select
            value={night.picked[raider.name] ?? ''}
            disabled={busy}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">As in the log</option>
            {ALL_SPECS.filter((s) => s.className === raider.className).map((s) => (
              <option key={s.spec} value={s.spec}>
                {s.spec}
              </option>
            ))}
          </select>
        </label>
      )}
      {list && raider.spec && <SpecList spec={raider.spec} list={list} />}
      <ul className="bosses">
        {raider.fights.map((fight, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the same boss can be pulled many times
          <Boss key={i} fight={fight} reports={night.logs.length} />
        ))}
      </ul>
    </div>
  );
}
