import {
  armoryLink,
  type CharacterNames,
  type MatchResult,
  type Person,
  personArmory,
  type Reserve,
  type SignedUpAs,
} from '@raid/shared';
import { Fragment, type ReactNode, useState } from 'react';
import { byName, plural } from '../format.ts';
import type { Found } from '../search.ts';
import { ArmoryIcon, ArmoryLink } from './ArmoryLink.tsx';
import { PersonLine } from './RaidCard.tsx';
import { RoleGroups } from './RoleGroups.tsx';

interface Props {
  signups: Person[];
  /** One result for each softres.it sheet used tonight. */
  sheets: { id: string; result: MatchResult }[];
  /** The person marked, such as the raider this browser belongs to. */
  found: string | null;
  /** What fits the search, or null when nobody is searching. */
  search: Found | null;
  /** Officers' notes, by person. */
  notes: Record<string, string>;
  /** What people signed up as whom an officer switched. Empty for raiders. */
  signedUpAs: Record<string, SignedUpAs>;
  /** In-game names officers entered, by person. */
  characters: CharacterNames;
  seen: CharacterNames;
  onPick?: (id: string) => void;
  onMatch?: (person: string, character: string) => void;
  /** Shows who is missing, given who has no reserves. Only for officers. */
  missing?: (without: Person[] | null) => ReactNode;
  /** Only on an open night without a Raid-Helper signup. */
  onAddReservers?: () => Promise<unknown>;
}

/** Each class together. */
const byClass = (people: Person[]) =>
  [...people].sort(
    (a, b) => (a.className ?? '').localeCompare(b.className ?? '') || a.name.localeCompare(b.name),
  );

/** The item marked, and in whose list it was selected. */
interface Lit {
  item: number;
  row: string;
}

/** An item more than one person reserved shows how many, and selecting it lights up every copy. */
function Items(props: {
  reserves: Reserve[];
  /** Names of the people who reserved each item. */
  wanted: Map<number, string[]>;
  lit: Lit | null;
  /** Whose list this is, so the names show only where they were asked for. */
  row: string;
  onLight: (lit: Lit | null) => void;
}) {
  const { reserves, wanted, lit, row, onLight } = props;
  return (
    <span className="items">
      {reserves.map((r) => {
        const names = wanted.get(r.itemId) ?? [];
        const here = lit?.item === r.itemId && lit.row === row;
        return names.length > 1 ? (
          <Fragment key={r.itemId}>
            <button
              type="button"
              className="shared-item"
              aria-pressed={lit?.item === r.itemId}
              title={`Reserved by ${names.join(', ')}`}
              onClick={() => onLight(here ? null : { item: r.itemId, row })}
            >
              {r.item} <span className="count">×{names.length}</span>
            </button>
            {here && <span className="muted">Reserved by {names.join(', ')}</span>}
          </Fragment>
        ) : (
          <span key={r.itemId}>{r.item}</span>
        );
      })}
    </span>
  );
}

export function Signups(props: Props) {
  const {
    signups,
    sheets,
    found,
    search,
    notes,
    signedUpAs,
    characters,
    seen,
    onPick,
    onMatch,
    missing,
    onAddReservers,
  } = props;
  const [adding, setAdding] = useState(false);
  const [lit, setLit] = useState<Lit | null>(null);
  const reservesOf = (id: string) =>
    sheets.flatMap(({ result }) => result.people.find((p) => p.id === id)?.reserves ?? []);
  // Whoever answered that they aren't coming is left out of this list.
  const coming = signups.filter((p) => p.status !== 'absent');
  const listed = search ? search.signups.filter((p) => p.status !== 'absent') : coming;
  const without = coming.filter((p) => reservesOf(p.id).length === 0);
  const unmatched = sheets.flatMap(({ id, result }) =>
    result.unmatched.map((u) => ({ ...u, key: `${id}/${u.character}` })),
  );
  const unmatchedShown = search
    ? unmatched.filter((u) =>
        search.fits(
          u.character,
          u.reserves.map((r) => r.itemId),
        ),
      )
    : unmatched;
  const wanted = new Map<number, string[]>();
  const count = (name: string, reserves: Reserve[]) => {
    // Two sheets can hold the same item for one person, who still counts once.
    for (const item of new Set(reserves.map((r) => r.itemId))) {
      wanted.set(item, [...(wanted.get(item) ?? []), name]);
    }
  };
  for (const p of coming) count(p.name, reservesOf(p.id));
  for (const u of unmatched) count(u.character, u.reserves);
  const shared = { wanted, lit, onLight: setLit };
  const unknownSpec = coming.filter((p) => !p.role);
  const row = (p: Person) => {
    const reserves = reservesOf(p.id);
    const armory = personArmory(p, characters, seen);
    return (
      <li key={p.id} className={p.id === found ? 'found' : undefined}>
        {onPick ? (
          <div className="person-row">
            <button type="button" className="slot" onClick={() => onPick(p.id)}>
              <PersonLine person={p} note={notes[p.id]} was={signedUpAs[p.id]} short />
            </button>
            <ArmoryIcon href={armory} name={p.name} />
          </div>
        ) : (
          <div className="slot">
            <PersonLine
              person={p}
              note={notes[p.id]}
              was={signedUpAs[p.id]}
              armory={armory}
              short
            />
          </div>
        )}
        {reserves.length > 0 ? (
          <Items reserves={reserves} row={p.id} {...shared} />
        ) : (
          sheets.length > 0 && <span className="muted">No reserves</span>
        )}
      </li>
    );
  };
  return (
    <section className="panel">
      <h2>Signups</h2>
      <p className="muted">
        {plural(coming.length, 'person', 'people')} signed up.
        {sheets.length > 0 && without.length > 0 && ` ${without.length} without reserves.`}
      </p>
      {missing?.(sheets.length > 0 ? without : null)}
      {[...wanted.values()].some((names) => names.length > 1) && (
        <p className="muted">
          A number means that many people reserved the item, counting every raid. Select it to see
          who.
        </p>
      )}
      {onAddReservers && unknownSpec.length > 0 && (
        <p className="warn">
          Select these people to pick their class and spec:{' '}
          {unknownSpec.map((p) => p.name).join(', ')}
        </p>
      )}
      {unmatchedShown.length > 0 && (
        <div className="unmatched">
          <h3>Reserved but not signed up</h3>
          {onMatch && !onAddReservers && (
            <p className="muted">
              Signed up under another name? Pick them under “Who is this?” and the page remembers.
            </p>
          )}
          {onAddReservers && (
            <div className="stack">
              <p className="muted">
                This night has no Raid-Helper signup. This adds everyone below with the class and
                spec they reserved with. Someone with two characters is added once.
              </p>
              <button
                type="button"
                className="start"
                disabled={adding}
                onClick={async () => {
                  setAdding(true);
                  await onAddReservers();
                  setAdding(false);
                }}
              >
                Add everyone who reserved
              </button>
            </div>
          )}
          <ul>
            {unmatchedShown.map((u) => (
              <li key={u.key}>
                <ArmoryLink
                  className={`name ${u.className.toLowerCase()}`}
                  href={armoryLink(u.character)}
                >
                  {u.character}
                </ArmoryLink>
                <Items reserves={u.reserves} row={u.key} {...shared} />
                {onMatch && (
                  <select
                    aria-label={`Who is ${u.character}?`}
                    value=""
                    onChange={(e) => onMatch(e.target.value, u.character)}
                  >
                    <option value="">Who is this?</option>
                    {byName(without).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {search && listed.length === 0 && <p role="status">No signup fits the search.</p>}
      <div className="signups">
        <RoleGroups people={byClass(listed)}>{row}</RoleGroups>
      </div>
    </section>
  );
}
