import { armoryLink, type LootView, type PastAward } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf, officerKey } from '../api.ts';
import { raidDate } from '../format.ts';
import { ArmoryLink } from '../parts/ArmoryLink.tsx';
import { AwardMarks } from '../parts/Loot.tsx';
import { ItemName } from '../parts/PasteLoot.tsx';
import { RecordLoot } from '../parts/RecordLoot.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';

const PAGE = 100;

/** Someone's main and alts count as one. A pug is known only by the character. */
const winnerKey = (a: PastAward, people: LootView['people']) =>
  a.personId ? (people[a.personId]?.player ?? a.personId) : `pug/${a.character.toLowerCase()}`;

const byName = (options: Map<string, string>) =>
  [...options].sort(([, a], [, b]) => a.localeCompare(b));

export function LootPage() {
  const [view, setView] = useState<LootView | null>(null);
  const [error, setError] = useState('');
  const [winner, setWinner] = useState('');
  const [item, setItem] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    api<LootView>('GET', 'loot').then(setView, (problem) => setError(messageOf(problem)));
  }, []);

  const people = view?.people ?? {};
  const awards = view?.awards ?? [];
  const winners = new Map<string, string>();
  const items = new Map<string, string>();
  for (const a of awards) {
    items.set(String(a.itemId), a.item || `Item ${a.itemId}`);
    if (!a.character) continue;
    const key = winnerKey(a, people);
    winners.set(key, people[key]?.name ?? a.character);
  }
  const found = awards.filter(
    (a) =>
      (!winner || (a.character !== '' && winnerKey(a, people) === winner)) &&
      (!item || String(a.itemId) === item),
  );
  const nights = new Map<string, PastAward[]>();
  for (const a of found.slice(0, shown)) {
    const key = `${a.night.startTime}/${a.night.title}/${a.night.id}`;
    nights.set(key, [...(nights.get(key) ?? []), a]);
  }

  return (
    <main className={officerKey() ? 'tools narrow' : 'narrow'}>
      <ToolsHeader title="Loot" />
      <p className="muted">
        Who won what, newest first.
        {officerKey() && ' To correct something, select its raid.'}
      </p>
      {officerKey() && <RecordLoot />}
      <div className="raid-form">
        <label>
          Winner
          <select
            value={winner}
            onChange={(e) => {
              setWinner(e.target.value);
              setShown(PAGE);
            }}
          >
            <option value="">Everyone</option>
            {byName(winners).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Item
          <select
            value={item}
            onChange={(e) => {
              setItem(e.target.value);
              setShown(PAGE);
            }}
          >
            <option value="">All items</option>
            {byName(items).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!view && !error && <p className="muted">Loading…</p>}
      {view && found.length === 0 && (
        <p>{awards.length === 0 ? 'No loot has been recorded yet.' : 'Nothing was found.'}</p>
      )}
      {[...nights].map(([key, list]) => (
        <section key={key}>
          <h2>
            {list[0]?.night.id ? (
              <a href={`/night/${list[0].night.id}`}>{list[0].night.title}</a>
            ) : (
              list[0]?.night.title
            )}
            , {raidDate(list[0]?.night.startTime ?? '')}
          </h2>
          <ul className="loot">
            {list.map((a) => {
              const name = people[people[a.personId ?? '']?.player ?? '']?.name;
              return (
                <li key={a.id}>
                  <ItemName award={a} items={view?.items ?? {}} />
                  <span>
                    {a.character ? (
                      <ArmoryLink href={armoryLink(a.character)}>{a.character}</ArmoryLink>
                    ) : (
                      'Disenchanted'
                    )}
                    {name && name !== a.character && <span className="muted"> ({name})</span>}
                    <AwardMarks award={a} />
                  </span>
                  <span className="muted">{a.raid}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {found.length > shown && (
        <button type="button" className="start" onClick={() => setShown(shown + PAGE)}>
          Show older loot
        </button>
      )}
    </main>
  );
}
