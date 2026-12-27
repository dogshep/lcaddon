import { ALL_SPECS, type NightView, type Pair } from '@raid/shared';
import { type FormEvent, useState } from 'react';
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

function AddPerson({ nightId, send }: { nightId: string; send: Send }) {
  const [name, setName] = useState('');
  const [spec, setSpec] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await send('POST', `nights/${nightId}/signups`, { name, ...specOf(spec) })) setName('');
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
      <button type="submit">Add person</button>
    </form>
  );
}

function PasteSheet({ sheetIds, send }: { sheetIds: string[]; send: Send }) {
  const [sheet, setSheet] = useState(sheetIds[0] ?? '');
  const [csv, setCsv] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await send('POST', `sheets/${sheet}/paste`, { csv })) setCsv('');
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
      {view.signups.map((p) => (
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

function EditRaids({ view, send }: { view: NightView; send: Send }) {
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
      onSubmit={(e) => {
        e.preventDefault();
        send('PATCH', `nights/${view.night.id}`, {
          version: view.nightVersion,
          title,
          raids: raids.map(toRaidInput),
        });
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

export function Tools({ view, send }: { view: NightView; send: Send }) {
  return (
    <section className="panel">
      <h2>Officer tools</h2>
      <details>
        <summary>Add a person by hand</summary>
        <AddPerson nightId={view.night.id} send={send} />
      </details>
      <details>
        <summary>Paste a softres.it export</summary>
        <PasteSheet sheetIds={view.sheets.map((s) => s.id)} send={send} />
      </details>
      <details>
        <summary>Keep people together or apart</summary>
        <Pairs view={view} send={send} />
      </details>
      <details>
        <summary>Change raids, links and role numbers</summary>
        <EditRaids key={view.nightVersion} view={view} send={send} />
      </details>
    </section>
  );
}
