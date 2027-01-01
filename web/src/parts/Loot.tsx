import {
  type Award,
  armoryLink,
  easternDate,
  itemName,
  matchPeople,
  type NewAward,
  type NightView,
  RAID_ITEMS,
  raidsOf,
  rollOf,
  tidyName,
} from '@raid/shared';
import { useState } from 'react';
import { ArmoryLink } from './ArmoryLink.tsx';
import { ItemName, nameOf, PasteLoot, ROLLS, RollMark } from './PasteLoot.tsx';
import type { Send } from './Tools.tsx';

const EARLY_MS = 2 * 3_600_000;
/** Choices in the winner list that are not a person. */
const PUG = 'pug';
const NOBODY = 'nobody';

const peopleOf = (view: NightView) =>
  [...view.signups, ...view.gone, ...(view.filledIn ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

/** The in-game name if anyone told us, or else the signup name. */
function characterOf(view: NightView, id: string): string {
  const reserved = view.sheets
    .flatMap((s) => matchPeople(peopleOf(view), s.reserves, view.matches).people)
    .find((p) => p.id === id && p.character)?.character;
  const signup = peopleOf(view).find((p) => p.id === id)?.name;
  // Discord names can hold characters that an in-game name cannot.
  const nickname = tidyName((signup ?? '').replace(/[;|\r\n]/g, ' ')).slice(0, 48);
  return view.characters[id] ?? reserved ?? nickname;
}

/** Items an officer can pick by name when adding one by hand. */
function itemsOf(view: NightView): Map<string, number> {
  const items = new Map<string, number>();
  for (const raid of view.night.raids) {
    for (const [id, name] of Object.entries(RAID_ITEMS[raid.typeId] ?? {})) {
      items.set(name, Number(id));
    }
  }
  for (const r of view.sheets.flatMap((s) => s.reserves)) items.set(r.item, r.itemId);
  return new Map([...items].sort(([a], [b]) => a.localeCompare(b)));
}

function findItem(view: NightView, typed: string): number | null {
  const text = typed.trim();
  const number = text.match(/^\d{1,9}$/)?.[0] ?? text.match(/item=(\d{1,9})/)?.[1];
  if (number) return Number(number) || null;
  for (const [name, id] of itemsOf(view)) {
    if (name.toLowerCase() === text.toLowerCase()) return id;
  }
  return null;
}

/** Changes an award, or adds one when `award` is null. */
function AwardForm(props: {
  view: NightView;
  award: Award | null;
  onSave: (award: NewAward) => Promise<boolean>;
  onRemove?: () => void;
  onClose?: () => void;
}) {
  const { view, award, onSave, onRemove, onClose } = props;
  const people = peopleOf(view);
  const first = !award ? '' : (award.personId ?? (award.character ? PUG : NOBODY));
  const [item, setItem] = useState('');
  const [winner, setWinner] = useState(first);
  const [name, setName] = useState(first === PUG ? (award?.character ?? '') : '');
  const [raidId, setRaidId] = useState(award?.raidId ?? '');
  const firstRoll = (award && rollOf(award)) ?? '';
  const [roll, setRoll] = useState(firstRoll);
  const [problem, setProblem] = useState('');
  const personId = [PUG, NOBODY, ''].includes(winner) ? null : winner;
  const raids = raidsOf(view, personId);
  const raid = raids.length === 1 ? raids[0] : raids.find((r) => r.id === raidId);

  return (
    <form
      className="raid-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const itemId = award?.itemId ?? findItem(view, item);
        if (!itemId) {
          setProblem(
            `Nothing was added, because the planner does not know the item “${item.trim()}”. Pick one ` +
              'from the list that opens as you type, or enter its number or Wowhead link.',
          );
          return;
        }
        setProblem('');
        const same = winner === first && personId !== null;
        const saved = await onSave({
          itemId,
          item: award?.item ?? itemName(itemId),
          character: same
            ? (award?.character ?? '')
            : personId
              ? characterOf(view, personId)
              : winner === PUG
                ? name
                : '',
          personId,
          raidId: raid?.id ?? null,
          at: award?.at ?? easternDate(view.night.startTime),
          ...(award && roll === firstRoll
            ? { offspec: award.offspec, roll: award.roll ?? null }
            : { offspec: roll ? roll === 'OS' : null, roll: roll || null }),
          source: award?.source ?? 'hand',
          sourceId: award?.sourceId ?? null,
        });
        if (saved && !award) {
          setItem('');
          setWinner('');
          setName('');
        }
      }}
    >
      {!award && (
        <label>
          Item
          <input
            required
            maxLength={200}
            list="loot-items"
            placeholder="Name, number or Wowhead link"
            value={item}
            aria-invalid={problem !== ''}
            onChange={(e) => {
              setItem(e.target.value);
              setProblem('');
            }}
          />
          <datalist id="loot-items">
            {[...itemsOf(view).keys()].map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </label>
      )}
      <label>
        Winner
        <select required value={winner} onChange={(e) => setWinner(e.target.value)}>
          <option value="">Who won it?</option>
          <option value={PUG}>Someone who did not sign up</option>
          <option value={NOBODY}>Nobody, disenchanted</option>
          {award?.personId && !people.some((p) => p.id === award.personId) && (
            <option value={award.personId}>{award.character}</option>
          )}
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {winner === PUG && (
        <label>
          Their name in the game
          <input required maxLength={48} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      {raids.length > 1 && (
        <label>
          Raid
          <select value={raid?.id ?? ''} onChange={(e) => setRaidId(e.target.value)}>
            <option value="">Not known</option>
            {raids.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {winner !== NOBODY && (
        <label>
          Roll
          <select value={roll} onChange={(e) => setRoll(e.target.value)}>
            <option value="">Not known</option>
            {Object.entries(ROLLS).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            {firstRoll && !ROLLS[firstRoll] && <option value={firstRoll}>{firstRoll}</option>}
          </select>
        </label>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      <div className="row ranges">
        <button type="submit" className="main">
          {award ? 'Save change' : 'Add item'}
        </button>
        {onRemove && (
          <button type="button" className="danger" onClick={onRemove}>
            Remove item
          </button>
        )}
        {onClose && (
          <button type="button" className="quiet" onClick={onClose}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export const AwardMarks = ({ award }: { award: Award }) => (
  <>
    <RollMark award={award} />
    {award.reserved && <span className="tag"> Reserved</span>}
  </>
);

/** Who won what on this night. Everyone sees the list, and officers record and correct it. */
export function Loot(props: {
  view: NightView;
  now: number;
  send: Send;
  /** The form for pasted loot is open. */
  pasting: boolean;
  onPasting: (open: boolean) => void;
}) {
  const { view, now, send, pasting, onPasting } = props;
  const [changing, setChanging] = useState('');
  const { night, loot } = view;
  const officer = view.officer !== null;
  const finished = night.status === 'finished';
  const awards = loot?.awards ?? [];
  const starts = night.raids.map((r) => Date.parse(r.startTime));
  const started = finished || now >= Math.min(...starts) - EARLY_MS;

  const names = new Map(peopleOf(view).map((p) => [p.id, p]));
  const groups = [...night.raids, null]
    .map((raid) => ({
      raid,
      // A raid can be taken off the night after its loot was saved.
      list: awards.filter((a) =>
        raid ? a.raidId === raid.id : !night.raids.some((r) => r.id === a.raidId),
      ),
    }))
    .filter((g) => g.list.length > 0);
  const save = (next: (Award | NewAward)[]) =>
    send('PUT', `nights/${night.id}/loot`, { version: loot?.version ?? null, awards: next });

  const line = (a: Award) => {
    const person = names.get(a.personId ?? '');
    return (
      <>
        <ItemName award={a} items={view.items} />
        <span>
          <span className={person ? `name ${person.className?.toLowerCase() ?? ''}` : undefined}>
            {a.character ? (
              <ArmoryLink href={armoryLink(a.character)}>{a.character}</ArmoryLink>
            ) : (
              'Disenchanted'
            )}
          </span>
          {person && person.name !== a.character && <span className="muted"> ({person.name})</span>}
          <AwardMarks award={a} />
        </span>
      </>
    );
  };

  return (
    <section className="panel stack" aria-label="Loot">
      <h2>Loot</h2>
      {officer && finished && !loot && !night.lootOnly && (
        <p className="problem" role="status">
          This night's loot is not recorded yet. Add it before the loot master clears Gargul.
        </p>
      )}
      {awards.length === 0 && (loot || !(officer && finished)) && (
        <p className="muted">
          {loot
            ? 'There was no loot this night.'
            : finished
              ? 'Officers have not added this night’s loot yet.'
              : 'Items people win show here after the raid.'}
        </p>
      )}
      {groups.map(({ raid, list }) => (
        <div key={raid?.id ?? ''}>
          {(night.raids.length > 1 || !raid) && <h3>{raid?.name ?? 'Raid not known'}</h3>}
          <ul className="loot">
            {list.map((a) =>
              changing === a.id ? (
                <li key={a.id} className="changing">
                  {line(a)}
                  <AwardForm
                    view={view}
                    award={a}
                    onSave={async (next) => {
                      const saved = await save(
                        awards.map((x) => (x.id === a.id ? { ...next, id: a.id } : x)),
                      );
                      if (saved) setChanging('');
                      return saved;
                    }}
                    onRemove={() => save(awards.filter((x) => x.id !== a.id))}
                    onClose={() => setChanging('')}
                  />
                </li>
              ) : (
                <li key={a.id}>
                  {line(a)}
                  {officer && (
                    <button
                      type="button"
                      className="link"
                      aria-label={`Change ${nameOf(a, view.items)}, ${a.character || 'disenchanted'}`}
                      onClick={() => setChanging(a.id)}
                    >
                      Change
                    </button>
                  )}
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
      {!officer && <a href="/loot">All loot</a>}
      {officer && started && (
        <>
          {pasting ? (
            <PasteLoot view={view} send={send} onClose={() => onPasting(false)} />
          ) : (
            <div className="row">
              <button type="button" onClick={() => onPasting(true)}>
                Paste loot from Gargul
              </button>
              {!loot && !night.lootOnly && (
                <button type="button" onClick={() => save([])}>
                  No loot tonight
                </button>
              )}
              <a href="/loot">All loot</a>
            </div>
          )}
          <details>
            <summary>Add an item by hand</summary>
            <AwardForm view={view} award={null} onSave={(next) => save([...awards, next])} />
          </details>
        </>
      )}
    </section>
  );
}
