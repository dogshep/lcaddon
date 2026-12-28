import { ALL_SPECS, type NightView, type Pair } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { byName } from '../format.ts';
import { type RaidDraft, RaidsForm, toRaidInput } from './RaidsForm.tsx';

export function SpecSelect(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <select
      aria-label={props.label}
      required
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
    >
      <option value="">Class and spec</option>
      {ALL_SPECS.map((s) => (
        <option key={`${s.className}/${s.spec}`} value={`${s.className}/${s.spec}`}>
          {s.className}, {s.spec}
        </option>
      ))}
    </select>
  );
}

export const specOf = (value: string) => {
  const [className = '', spec = ''] = value.split('/');
  return { className, spec };
};

/** Runs a change and says whether it worked. */
export type Send = (method: string, path: string, body: unknown) => Promise<boolean>;

function AddPerson({ view, send }: { view: NightView; send: Send }) {
  const [name, setName] = useState('');
  const [spec, setSpec] = useState('');
  const [altOf, setAltOf] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    const person = { name, ...specOf(spec), altOf: altOf || undefined };
    if (await send('POST', `nights/${view.night.id}/signups`, person)) {
      setName('');
      setAltOf('');
    }
  }
  return (
    <form className="row" onSubmit={submit}>
      <input
        required
        maxLength={40}
        aria-label="Name"
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <SpecSelect label="Class and spec" value={spec} onChange={setSpec} />
      <select aria-label="Main or alt" value={altOf} onChange={(e) => setAltOf(e.target.value)}>
        <option value="">Main character</option>
        {byName(view.signups)
          .filter((p) => !p.altOf)
          .map((p) => (
            <option key={p.id} value={p.id}>
              Alt of {p.name}
            </option>
          ))}
      </select>
      <button type="submit">Add person</button>
    </form>
  );
}

function PasteSheet(props: { sheetIds: string[]; send: Send; onDone: () => void }) {
  const { sheetIds, send, onDone } = props;
  const [sheet, setSheet] = useState(sheetIds[0] ?? '');
  const [csv, setCsv] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await send('POST', `sheets/${sheet}/paste`, { csv })) onDone();
  }
  if (sheetIds.length === 0) return <p className="muted">No raid tonight has a softres.it link.</p>;
  return (
    <form className="stack" onSubmit={submit}>
      {sheetIds.length > 1 && (
        <select aria-label="Sheet" value={sheet} onChange={(e) => setSheet(e.target.value)}>
          {sheetIds.map((id) => (
            <option key={id}>{id}</option>
          ))}
        </select>
      )}
      <textarea
        required
        rows={4}
        aria-label="CSV export"
        placeholder="On softres.it, export the sheet as CSV and paste it here"
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
      />
      <button type="submit" className="start">
        Load reserves
      </button>
    </form>
  );
}

function Pairs({ view, send }: { view: NightView; send: Send }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [kind, setKind] = useState<Pair['kind']>('together');
  const pairs = view.officer?.pairs ?? [];
  const names = new Map(view.signups.map((p) => [p.id, p.name]));
  const save = (next: Pair[]) =>
    send('PATCH', 'settings', { version: view.officer?.settingsVersion, pairs: next });
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (a !== b && (await save([...pairs, { a, b, kind }]))) {
      setA('');
      setB('');
    }
  }
  const person = (label: string, value: string, set: (v: string) => void) => (
    <select required aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {byName(view.signups).map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
  const shown = pairs.filter((p) => names.has(p.a) && names.has(p.b));
  return (
    <div className="stack">
      <p className="muted">Only officers see these. The split follows them when balance allows.</p>
      <ul>
        {shown.map((p) => (
          <li key={`${p.a}/${p.b}/${p.kind}`} className="row">
            {names.get(p.a)} and {names.get(p.b)}, {p.kind}
            <button
              type="button"
              className="quiet"
              onClick={() => save(pairs.filter((x) => x !== p))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={submit}>
        {person('First person', a, setA)}
        {person('Second person', b, setB)}
        <select
          aria-label="Together or apart"
          value={kind}
          onChange={(e) => setKind(e.target.value as Pair['kind'])}
        >
          <option value="together">Keep together</option>
          <option value="apart">Keep apart</option>
        </select>
        <button type="submit">Add pair</button>
      </form>
    </div>
  );
}

/** Lists only who is marked. Nothing else on the page shows it, as officers may share their screen. */
function Anchors({ view, send }: { view: NightView; send: Send }) {
  const [person, setPerson] = useState('');
  const ids = view.officer?.anchors ?? [];
  const marked = byName([...view.signups, ...view.gone].filter((p) => ids.includes(p.id)));
  const save = (id: string, anchor: boolean) => send('PUT', 'anchors', { person: id, anchor });
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await save(person, true)) setPerson('');
  }
  return (
    <div className="stack">
      <p className="muted">
        Anchors help carry a raid, such as shot callers and steady healers. Splits share them out
        evenly. Only officers see this list.
      </p>
      <ul>
        {marked.map(({ id, name }) => (
          <li key={id} className="row">
            {name}
            <button
              type="button"
              className="quiet"
              aria-label={`Remove ${name}`}
              onClick={() => save(id, false)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={submit}>
        <select
          required
          aria-label="Person to add as an anchor"
          value={person}
          onChange={(e) => setPerson(e.target.value)}
        >
          <option value="">Person</option>
          {byName(view.signups)
            .filter((p) => !p.altOf && !ids.includes(p.id))
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <button type="submit">Add anchor</button>
      </form>
    </div>
  );
}

function EditRaids(props: { view: NightView; send: Send; onDone: () => void }) {
  const { view, send, onDone } = props;
  const [title, setTitle] = useState(view.night.title);
  const [raids, setRaids] = useState<RaidDraft[]>(() =>
    view.night.raids.map((r) => ({
      key: r.id,
      id: r.id,
      typeId: r.typeId,
      name: r.name,
      sheetLink: r.sheetId ?? '',
      startTime: r.startTime,
      targets: r.targets,
    })),
  );
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const saved = await send('PATCH', `nights/${view.night.id}`, {
          version: view.nightVersion,
          title,
          raids: raids.map(toRaidInput),
        });
        if (saved) onDone();
      }}
    >
      <label>
        Title
        <input required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <RaidsForm raids={raids} onChange={setRaids} />
      <button type="submit" className="start">
        Save raids
      </button>
    </form>
  );
}

function DeleteNight({ view, send }: { view: NightView; send: Send }) {
  const [sure, setSure] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await send('DELETE', `nights/${view.night.id}`, undefined)) location.href = '/raids';
      }}
    >
      <p>
        This removes the night, its rosters, its record of who raided
        {view.loot && view.loot.awards.length > 0 && ' and its loot'}. It cannot be undone.
        Raid-Helper and softres.it are not changed.
      </p>
      <label className="check">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
        Delete {view.night.title}
      </label>
      <button type="submit" className="danger start" disabled={!sure}>
        Delete this raid night
      </button>
    </form>
  );
}

/** Asks who raided, so later nights this week keep everyone in the same raid. */
export function FinishNight(props: { view: NightView; send: Send; onClose: () => void }) {
  const { view, send, onClose } = props;
  const names = new Map([...view.gone, ...view.signups].map((p) => [p.id, p.name]));
  const [missed, setMissed] = useState(() => new Set<string>());
  const placed = (raidId: string) =>
    (view.rosters.slots[raidId] ?? []).flatMap((s) => (s ? [s.id] : []));
  const toggle = (key: string) => {
    const next = new Set(missed);
    if (!next.delete(key)) next.add(key);
    setMissed(next);
  };
  return (
    <form
      className="panel stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const raided = Object.fromEntries(
          view.night.raids.map((r) => [
            r.id,
            placed(r.id).filter((id) => !missed.has(`${r.id}/${id}`)),
          ]),
        );
        const path = `nights/${view.night.id}/finish`;
        if (await send('POST', path, { version: view.nightVersion, raided })) onClose();
      }}
    >
      <h2>Who raided?</h2>
      <p className="muted">
        Clear anyone who did not kill a boss. Everyone else stays in the same raid until the weekly
        reset.
      </p>
      {view.night.raids.map((r) => (
        <fieldset key={r.id} className="raid-form">
          <legend>{r.name}</legend>
          <div className="checks">
            {placed(r.id).map((id) => (
              <label key={id}>
                <input
                  type="checkbox"
                  checked={!missed.has(`${r.id}/${id}`)}
                  onChange={() => toggle(`${r.id}/${id}`)}
                />
                {names.get(id)}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="row">
        <button type="submit" className="main">
          Finish night
        </button>
        <button type="button" className="quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** What each tool is called, in the menu and above its form. */
export const TOOLS = {
  person: 'Add a person or an alt by hand',
  paste: 'Paste a softres.it export',
  pairs: 'Keep people together or apart',
  anchors: 'Spread anchors across raids',
  raids: 'Change raids, links and role numbers',
  delete: 'Delete this raid night',
};

export type ToolName = keyof typeof TOOLS;

/** The form of the one tool an officer opened. */
export function Tool(props: { name: ToolName; view: NightView; send: Send; onClose: () => void }) {
  const { name, view, send, onClose } = props;
  return (
    <section className="panel stack" aria-label={TOOLS[name]}>
      <div className="top">
        <h2>{TOOLS[name]}</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      {name === 'person' && <AddPerson view={view} send={send} />}
      {name === 'paste' && (
        <PasteSheet sheetIds={view.sheets.map((s) => s.id)} send={send} onDone={onClose} />
      )}
      {name === 'pairs' && <Pairs view={view} send={send} />}
      {name === 'anchors' && <Anchors view={view} send={send} />}
      {name === 'raids' && (
        <EditRaids key={view.nightVersion} view={view} send={send} onDone={onClose} />
      )}
      {name === 'delete' && <DeleteNight view={view} send={send} />}
    </section>
  );
}
