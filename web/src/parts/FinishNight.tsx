import {
  type BossKill,
  type KnownPerson,
  type NightView,
  type Raid,
  readKills,
  whoWasSeen,
} from '@raid/shared';
import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { byName } from '../format.ts';
import { FromAddon, type Seen } from './FromAddon.tsx';
import type { Send } from './Tools.tsx';

const labelOf = (p: KnownPerson) => (p.className ? `${p.name}, ${p.className}` : p.name);

/** One raid's roster to clear no-shows from, and a list to pick fill-ins from. */
function WhoRaided(props: {
  raid: Raid;
  /** Everyone to show, with the roster first. */
  shown: string[];
  roster: Set<string>;
  came: Set<string>;
  tonight: KnownPerson[];
  earlier: KnownPerson[];
  nameOf: (id: string) => string;
  pick: string;
  onPick: (id: string) => void;
  onAdd: () => void;
  onToggle: (id: string) => void;
}) {
  const { raid, shown, roster, came, pick, nameOf } = props;
  const left = (people: KnownPerson[]) => people.filter((p) => !shown.includes(p.id));
  const groups = [
    { label: 'On this night', people: left(props.tonight) },
    { label: 'From earlier nights', people: left(props.earlier) },
  ].filter((g) => g.people.length > 0);
  return (
    <fieldset className="stack who-raided">
      <legend>{raid.name}</legend>
      <div className="checks">
        {shown.map((id) => (
          <label key={id}>
            <input type="checkbox" checked={came.has(id)} onChange={() => props.onToggle(id)} />
            {nameOf(id)}
            {!roster.has(id) && <span className="tag"> Filled in</span>}
          </label>
        ))}
      </div>
      <div className="fill-in">
        <label>
          Someone filled in
          <select value={pick} onChange={(e) => props.onPick(e.target.value)}>
            <option value="">Pick a name</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {labelOf(p)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button type="button" disabled={!pick} onClick={props.onAdd}>
          Add
        </button>
      </div>
    </fieldset>
  );
}

/**
 * Asks who raided, so later nights this week keep everyone in the same raid. On a finished night it
 * corrects the answer.
 */
export function FinishNight(props: { view: NightView; send: Send; onClose: () => void }) {
  const { view, send, onClose } = props;
  const { night } = view;
  const finished = night.status === 'finished';
  const rosterOf = (raidId: string) =>
    (view.rosters.slots[raidId] ?? []).flatMap((s) => (s ? [s.id] : []));
  const [came, setCame] = useState(
    () => new Map(night.raids.map((r) => [r.id, night.raided?.[r.id] ?? rosterOf(r.id)])),
  );
  /** Fill-ins stay on show when they are cleared, so that a slip is easy to undo. */
  const [added, setAdded] = useState(came);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [known, setKnown] = useState<KnownPerson[]>([]);
  /** Everything pasted so far, because two people's addons may each have missed a kill. */
  const [kills, setKills] = useState(new Map<string, BossKill[]>());
  const [seen, setSeen] = useState(new Map<string, Seen>());
  useEffect(() => {
    // Without this list, people of this night can still be picked.
    api<KnownPerson[]>('GET', 'people').then(setKnown, () => {});
  }, []);

  const tonight = byName([...view.signups, ...view.gone, ...(view.filledIn ?? [])]);
  const here = new Set(tonight.map((p) => p.id));
  const earlier = known.filter((p) => !here.has(p.id));
  const names = new Map([...earlier, ...tonight].map((p) => [p.id, p.name]));
  const cameTo = (raidId: string) => came.get(raidId) ?? [];
  const early = !finished && new Date(night.startTime) > new Date();
  const set = (raidId: string, ids: string[]) => setCame(new Map(came).set(raidId, ids));

  function fillIn(text: string) {
    const { raid, kills: read } = readKills(text, night);
    const all = [...(kills.get(raid.id) ?? []), ...read];
    const found = whoWasSeen(all, raid.id, view, known);
    const next = new Map(came);
    next.set(raid.id, [
      ...new Set([...cameTo(raid.id).filter((id) => !found.missed.includes(id)), ...found.came]),
    ]);
    // Nobody is in two raids at once, unless the addon saw them in both.
    for (const other of night.raids) {
      if (other.id === raid.id || other.startTime !== raid.startTime) continue;
      const there = seen.get(other.id)?.came ?? [];
      next.set(
        other.id,
        cameTo(other.id).filter((id) => there.includes(id) || !found.came.includes(id)),
      );
    }
    setCame(next);
    setAdded(new Map(added).set(raid.id, [...(added.get(raid.id) ?? []), ...found.came]));
    setKills(new Map(kills).set(raid.id, all));
    const bosses = [...new Set(all.map((k) => k.boss))];
    setSeen(new Map(seen).set(raid.id, { ...found, bosses }));
  }

  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const raided = Object.fromEntries(
          night.raids.map((r) => {
            // A name that was picked but not added yet is meant too.
            const pick = picks[r.id];
            return [r.id, [...new Set([...cameTo(r.id), ...(pick ? [pick] : [])])]];
          }),
        );
        const path = `nights/${night.id}/finish`;
        if (await send('POST', path, { version: view.nightVersion, raided })) onClose();
      }}
    >
      <h2>Who raided?</h2>
      {early && (
        <p className="problem">
          This raid hasn’t started yet. If you finish it now, everyone ticked counts as having
          raided.
        </p>
      )}
      <p className="muted">
        Clear anyone who did not kill a boss, and add anyone who filled in. Everyone who raided
        stays in the same raid until the weekly reset.
      </p>
      <FromAddon
        raids={night.raids}
        seen={seen}
        nameOf={(id) => names.get(id) ?? 'Someone'}
        onText={fillIn}
      />
      {night.raids.map((r) => {
        const roster = rosterOf(r.id);
        const pick = picks[r.id] ?? '';
        return (
          <WhoRaided
            key={r.id}
            raid={r}
            shown={[...new Set([...roster, ...(added.get(r.id) ?? [])])]}
            roster={new Set(roster)}
            came={new Set(cameTo(r.id))}
            tonight={tonight}
            earlier={earlier}
            nameOf={(id) => names.get(id) ?? 'Someone'}
            pick={pick}
            onPick={(id) => setPicks({ ...picks, [r.id]: id })}
            onAdd={() => {
              set(r.id, [...cameTo(r.id), pick]);
              setAdded(new Map(added).set(r.id, [...(added.get(r.id) ?? []), pick]));
              setPicks({ ...picks, [r.id]: '' });
            }}
            onToggle={(id) =>
              set(
                r.id,
                cameTo(r.id).includes(id)
                  ? cameTo(r.id).filter((x) => x !== id)
                  : [...cameTo(r.id), id],
              )
            }
          />
        );
      })}
      <div className="row">
        <button type="submit" className="main">
          {finished ? 'Save who raided' : early ? 'Finish before it starts' : 'Finish night'}
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
