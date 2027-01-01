import {
  armoryLink,
  type CharacterNames,
  type MatchResult,
  type Person,
  personArmory,
  type Reserve,
  type Role,
  type SignedUpAs,
} from '@raid/shared';
import { type ReactNode, useState } from 'react';
import { byName, plural } from '../format.ts';
import type { Found } from '../search.ts';
import { ArmoryIcon, ArmoryLink } from './ArmoryLink.tsx';
import { PersonLine } from './RaidCard.tsx';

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
  onPick?: (id: string) => void;
  onMatch?: (person: string, character: string) => void;
  /** Shows who is missing, given who has no reserves. Only for officers. */
  missing?: (without: Person[] | null) => ReactNode;
  /** Only on an open night without a Raid-Helper signup. */
  onAddReservers?: () => Promise<unknown>;
}

const ROLES: [Role | null, string][] = [
  ['tank', 'Tanks'],
  ['healer', 'Healers'],
  ['melee', 'Melee'],
  ['ranged', 'Ranged'],
  [null, 'Role unknown'],
];

/** By role as a raid is built, each class together. Who isn't coming is last, out of the way. */
function byRole(people: Person[]) {
  const sorted = [...people].sort(
    (a, b) => (a.className ?? '').localeCompare(b.className ?? '') || a.name.localeCompare(b.name),
  );
  const here = sorted.filter((p) => p.status !== 'absent');
  return [
    ...ROLES.map(([role, title]) => ({ title, people: here.filter((p) => p.role === role) })),
    { title: 'Not coming', people: sorted.filter((p) => p.status === 'absent') },
  ].filter((group) => group.people.length > 0);
}

/** An item more than one person reserved shows how many, and selecting it lights up every copy. */
function Items(props: {
  reserves: Reserve[];
  /** Names of the people who reserved each item. */
  wanted: Map<number, string[]>;
  lit: number | null;
  onLight: (item: number | null) => void;
}) {
  const { reserves, wanted, lit, onLight } = props;
  return (
    <span className="items">
      {reserves.map((r) => {
        const names = wanted.get(r.itemId) ?? [];
        return names.length > 1 ? (
          <button
            key={r.itemId}
            type="button"
            className="shared-item"
            aria-pressed={lit === r.itemId}
            title={`Reserved by ${names.join(', ')}`}
            onClick={() => onLight(lit === r.itemId ? null : r.itemId)}
          >
            {r.item} <span className="count">×{names.length}</span>
          </button>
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
    onPick,
    onMatch,
    missing,
    onAddReservers,
  } = props;
  const [adding, setAdding] = useState(false);
  const [lit, setLit] = useState<number | null>(null);
  const reservesOf = (id: string) =>
    sheets.flatMap(({ result }) => result.people.find((p) => p.id === id)?.reserves ?? []);
  const coming = signups.filter((p) => p.status !== 'absent');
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
    const armory = personArmory(p, characters);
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
          <Items
            reserves={reserves}
            {...shared}
            // Someone who isn't coming isn't competing for the item.
            wanted={p.status === 'absent' ? new Map() : wanted}
          />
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
          A number means that many people reserved the item. Select it to see them all.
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
                <Items reserves={u.reserves} {...shared} />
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
      {search && search.signups.length === 0 && <p role="status">No signup fits the search.</p>}
      <div className="signups">
        {byRole(search?.signups ?? signups).map((group) => (
          <div key={group.title}>
            <h3>
              {group.title} <span className="muted">{group.people.length}</span>
            </h3>
            <ul>{group.people.map(row)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}
