import {
  type CheckedAward,
  characterKey,
  checkLoot,
  type Items,
  itemIcon,
  itemLink,
  type LootNight,
  type LootView,
  type NewAward,
  type NightSummary,
  type NightView,
  type ReadLoot,
  raidsOf,
  readLoot,
  rollOf,
} from '@raid/shared';
import { useState } from 'react';
import { api, messageOf } from '../api.ts';
import { byName, plural } from '../format.ts';
import type { Send } from './Tools.tsx';

const DAY_MS = 86_400_000;

/** What other nights know: earlier winners, and nights an award could belong to instead. */
interface Elsewhere {
  past: LootView['awards'];
  others: LootNight[];
}

async function lookAround(view: NightView): Promise<Elsewhere> {
  const [loot, nights] = await Promise.all([
    api<LootView>('GET', 'loot'),
    api<NightSummary[]>('GET', 'nights'),
  ]);
  const start = Date.parse(view.night.startTime);
  const near = nights.filter(
    (n) => n.id !== view.night.id && Math.abs(Date.parse(n.startTime) - start) < DAY_MS,
  );
  const others = await Promise.all(near.map((n) => api<NightView>('GET', `nights/${n.id}`)));
  return { past: loot.awards, others };
}

export const ROLLS: Record<string, string> = { MS: 'Main spec', OS: 'Off-spec' };

const WHY = {
  'day-after': 'From the day after. Select it if you raided past midnight.',
  'other-night': 'May be from another raid night that day.',
};

type Named = Pick<NewAward, 'item' | 'itemId'>;

export const nameOf = (award: Named, items: Items) =>
  award.item || items[award.itemId]?.name || `Item ${award.itemId}`;

export function ItemName({ award, items }: { award: Named; items: Items }) {
  const info = items[award.itemId];
  return (
    <a
      className={info ? `item q${info.quality}` : 'item'}
      href={itemLink(award.itemId)}
      target="_blank"
      rel="noreferrer"
    >
      {info && <img src={itemIcon(info.icon)} alt="" width="28" height="28" loading="lazy" />}
      <span>{nameOf(award, items)}</span>
    </a>
  );
}

export function RollMark({ award }: { award: Pick<NewAward, 'roll' | 'offspec'> }) {
  const roll = rollOf(award);
  if (!roll) return null;
  return (
    <>
      {' '}
      <span className={roll === 'MS' ? 'roll ms' : 'roll'} title={ROLLS[roll]}>
        {roll}
      </span>
    </>
  );
}

function CheckedRow(props: {
  view: NightView;
  row: CheckedAward;
  award: NewAward;
  selected: boolean;
  /** Who the officer picked, if they had to. */
  pick: string | null | undefined;
  onSelect: (selected: boolean) => void;
  onPick: (person: string | null) => void;
  onRaid: (raidId: string | null) => void;
}) {
  const { view, row, award, selected, pick } = props;
  const people = byName([...view.signups, ...view.gone, ...(view.filledIn ?? [])]);
  const person = people.find((p) => p.id === award.personId);
  const raids = raidsOf(view, award.personId);
  const item = nameOf(award, view.items);
  return (
    <li>
      <input
        type="checkbox"
        aria-label={`Save ${item} for ${award.character || 'nobody'}`}
        checked={selected}
        onChange={(e) => props.onSelect(e.target.checked)}
      />
      <span>
        <ItemName award={award} items={view.items} />
        <RollMark award={award} />
        {row.why && <span className="note">{WHY[row.why]}</span>}
      </span>
      <span>
        {award.character || 'Disenchanted'}
        {person && person.name !== award.character && (
          <span className="muted"> ({person.name})</span>
        )}
        {(row.unknown || pick !== undefined) && (
          <select
            aria-label={`Who is ${award.character}?`}
            value={pick ?? ''}
            onChange={(e) => props.onPick(e.target.value || null)}
          >
            <option value="">A pug, or not signed up</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </span>
      {raids.length === 1 ? (
        <span className="muted">{raids[0]?.name}</span>
      ) : (
        <select
          aria-label={`Raid for ${item}, ${award.character || 'disenchanted'}`}
          value={award.raidId ?? ''}
          onChange={(e) => props.onRaid(e.target.value || null)}
        >
          <option value="">Which raid?</option>
          {raids.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
    </li>
  );
}

const byIndex = <T,>(old: Record<number, T>, index: number, value: T) => ({
  ...old,
  [index]: value,
});

/** Reads loot copied from the game and lets the officer check it. Only the chosen awards are sent. */
export function PasteLoot(props: { view: NightView; send: Send; onClose: () => void }) {
  const { view, send, onClose } = props;
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [read, setRead] = useState<ReadLoot | null>(null);
  const [elsewhere, setElsewhere] = useState<Elsewhere>({ past: [], others: [] });
  const [picks, setPicks] = useState<Record<string, string | null>>({});
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [raids, setRaids] = useState<Record<number, string | null>>({});
  /** Awards taken back in the game that the officer keeps anyway. */
  const [kept, setKept] = useState<Record<string, boolean>>({});

  async function look() {
    setBusy(true);
    setProblem('');
    try {
      const next = await readLoot(text);
      const sheets = [
        ...view.sheets.map((s) => s.id),
        // The loot master's addon may still hold a sheet the night no longer uses.
        ...view.night.raids.map((r) => r.sheetAside),
      ];
      if (next.sheetId && !sheets.includes(next.sheetId)) {
        setProblem(
          `This loot is for the softres.it sheet ${next.sheetId}, which this night does not use. ` +
            'Open the right night, or paste the text from /gl export.',
        );
        return;
      }
      setElsewhere(await lookAround(view));
      setPicks({});
      setSelected({});
      setRaids({});
      setKept({});
      setRead(next);
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  if (!read) {
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          look();
        }}
      >
        <p>
          In the game, the loot master types <strong>/gl export</strong>, picks{' '}
          <strong>Detailed (JSON)</strong> and copies all of the text. That format says whether each
          item was an MS or OS roll. If you handed out loot with the guild’s own addon, select{' '}
          <strong>Copy loot</strong> there instead. Nothing is saved until you have checked it.
        </p>
        <label>
          Loot from the game
          <textarea required rows={6} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <div className="row">
          <button type="submit" className="main" disabled={busy}>
            {busy ? 'Reading…' : 'Check loot'}
          </button>
          <button type="button" className="quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  // Worked out again whenever the night changes, so loot someone else just saved is not added twice.
  const checked = checkLoot(read, {
    view,
    others: elsewhere.others,
    names: view.characters,
    past: [...elsewhere.past, ...(view.loot?.awards ?? [])],
    picks,
  });
  const rows = checked.awards.map((row) => {
    const picked = raids[row.index];
    const allowed =
      picked === null || raidsOf(view, row.award.personId).some((r) => r.id === picked);
    const award = picked !== undefined && allowed ? { ...row.award, raidId: picked } : row.award;
    return { row, award, on: selected[row.index] ?? row.selected };
  });
  const chosen = rows.filter((x) => x.on).map((x) => x.award);

  const removed = new Set(checked.undone.filter((a) => !kept[a.id]).map((a) => a.id));
  const rolls = new Map(checked.rolls.map(({ id, ...roll }) => [id, roll]));
  const changes = chosen.length + rolls.size + removed.size;

  return (
    <div className="stack">
      {rows.length === 0 && rolls.size > 0 ? (
        <p role="status">All of this loot is saved. The export also says how it was rolled for.</p>
      ) : rows.length === 0 && checked.undone.length > 0 ? null : rows.length === 0 ? (
        <p role="status">There is nothing new for this night in this export.</p>
      ) : (
        <ul className="loot-check">
          {rows.map(({ row, award, on }) => {
            const key = characterKey(award.character);
            return (
              <CheckedRow
                key={row.index}
                view={view}
                row={row}
                award={award}
                selected={on}
                pick={award.character ? picks[key] : undefined}
                onSelect={(x) => setSelected((old) => byIndex(old, row.index, x))}
                onPick={(person) => setPicks((old) => ({ ...old, [key]: person }))}
                onRaid={(raidId) => setRaids((old) => byIndex(old, row.index, raidId))}
              />
            );
          })}
        </ul>
      )}
      {checked.undone.length > 0 && (
        <fieldset>
          <legend>Taken back in the game. Remove them here too?</legend>
          {checked.undone.map((a) => (
            <label key={a.id} className="check">
              <input
                type="checkbox"
                checked={!kept[a.id]}
                onChange={(e) => setKept((old) => ({ ...old, [a.id]: !e.target.checked }))}
              />{' '}
              Remove {nameOf(a, view.items)}, {a.character || 'disenchanted'}
            </label>
          ))}
        </fieldset>
      )}
      <ul className="muted">
        {checked.saved > 0 && <li>Already saved: {checked.saved}</li>}
        {rolls.size > 0 && <li>Already saved, and gets its MS or OS mark: {rolls.size}</li>}
        {checked.leftOut > 0 && <li>Left out, from other nights: {checked.leftOut}</li>}
        {read.ignored > 0 && <li>Lines that are not loot: {read.ignored}</li>}
      </ul>
      {read.unread.length > 0 && (
        <div className="problem" role="status">
          <strong>Could not be read. Add these by hand if they matter.</strong>
          <ul>
            {read.unread.map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines never change order
              <li key={i} className="as-typed">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="row">
        {(rows.length > 0 || rolls.size > 0 || checked.undone.length > 0) && (
          <button
            type="button"
            className="main"
            disabled={busy || changes === 0}
            onClick={async () => {
              setBusy(true);
              const old = (view.loot?.awards ?? [])
                .filter((a) => !removed.has(a.id))
                .map((a) => ({ ...a, ...rolls.get(a.id) }));
              const awards = [...old, ...chosen];
              const body = { version: view.loot?.version ?? null, awards };
              if (await send('PUT', `nights/${view.night.id}/loot`, body)) onClose();
              else setBusy(false);
            }}
          >
            {busy
              ? 'Saving…'
              : chosen.length > 0
                ? `Save ${plural(chosen.length, 'item')}`
                : removed.size > 0
                  ? `Remove ${plural(removed.size, 'item')}`
                  : `Add ${plural(rolls.size, 'mark')}`}
          </button>
        )}
        <button type="button" onClick={() => setRead(null)}>
          Back to the text
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
