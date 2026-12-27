import { type FormEvent, useId, useState } from 'react';
import { messageOf } from '../api.ts';

export interface Field {
  key: string;
  label: string;
  hint?: string;
  maxLength?: number;
  /** An empty field is not refused. */
  optional?: boolean;
  type?: 'url' | 'month';
  options?: readonly { id: string; name: string }[];
}

type Item = Record<string, string>;

const RULES = {
  url: { pattern: 'https://.+', title: 'Use an address that starts with https://' },
  month: { pattern: '\\d{4}-(0[1-9]|1[0-2])', title: 'Write the month like 2024-06' },
};

function ItemForm(props: {
  fields: Field[];
  start: Item;
  action: string;
  busy: boolean;
  onSave: (item: Item) => void;
  onCancel: () => void;
}) {
  const { fields, action, busy, onSave, onCancel } = props;
  const [item, setItem] = useState(props.start);
  const formId = useId();
  return (
    <form
      className="raid-form"
      aria-label={action}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSave(Object.fromEntries(fields.map((f) => [f.key, (item[f.key] ?? '').trim()])));
      }}
    >
      {fields.map((f) => (
        <label key={f.key} htmlFor={`${formId}${f.key}`}>
          {f.label}
          {f.options ? (
            <select
              id={`${formId}${f.key}`}
              value={item[f.key]}
              onChange={(e) => setItem({ ...item, [f.key]: e.target.value })}
            >
              {f.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`${formId}${f.key}`}
              required={!f.optional}
              maxLength={f.maxLength}
              placeholder={f.hint}
              value={item[f.key] ?? ''}
              onChange={(e) => setItem({ ...item, [f.key]: e.target.value })}
              {...(f.type
                ? RULES[f.type]
                : f.optional
                  ? {}
                  : { pattern: '.*\\S.*', title: 'Fill this in' })}
            />
          )}
        </label>
      ))}
      <div className="row">
        <button type="submit" className="main" disabled={busy}>
          {action}
        </button>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** A short list officers keep in order. Every change is saved at once. */
export function ListEditor(props: {
  items: Item[];
  fields: Field[];
  /** What one item is called, such as "link". */
  one: string;
  max: number;
  nameOf: (item: Item) => string;
  /** Items only trade places with others in the same group. */
  groupOf?: (item: Item) => string;
  onSave: (items: Item[]) => Promise<void>;
}) {
  const { items, fields, one, max, nameOf, groupOf = () => '' } = props;
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(next: Item[]) {
    setBusy(true);
    setError('');
    try {
      await props.onSave(next);
      setEditing(null);
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  const canSwap = (a: number, b: number) => {
    const [x, y] = [items[a], items[b]];
    return x !== undefined && y !== undefined && groupOf(x) === groupOf(y);
  };
  const swap = (a: number, b: number) =>
    save(items.map((x, i) => (i === a ? items[b] : i === b ? items[a] : x) ?? x));
  const blank = Object.fromEntries(fields.map((f) => [f.key, f.options?.[0]?.id ?? '']));

  return (
    <>
      {items.length > 0 && (
        <ul className="stack">
          {items.map((item, i) => {
            const name = nameOf(item);
            return (
              <li key={JSON.stringify(item)}>
                {editing === i ? (
                  <ItemForm
                    fields={fields}
                    start={item}
                    action={`Save ${one}`}
                    busy={busy}
                    onSave={(next) => save(items.map((x, at) => (at === i ? next : x)))}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <div className="row">
                    <span className="name">{name}</span>
                    <button
                      type="button"
                      className="link"
                      aria-label={`Move ${name} up`}
                      disabled={busy || editing !== null || !canSwap(i, i - 1)}
                      onClick={() => swap(i, i - 1)}
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      className="link"
                      aria-label={`Move ${name} down`}
                      disabled={busy || editing !== null || !canSwap(i, i + 1)}
                      onClick={() => swap(i, i + 1)}
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      className="link"
                      aria-label={`Change ${name}`}
                      disabled={busy || editing !== null}
                      onClick={() => setEditing(i)}
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      className="link"
                      aria-label={`Remove ${name}`}
                      disabled={busy || editing !== null}
                      onClick={() => save(items.filter((_, at) => at !== i))}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editing === 'new' && (
        <ItemForm
          fields={fields}
          start={blank}
          action={`Add ${one}`}
          busy={busy}
          onSave={(item) => save([...items, item])}
          onCancel={() => setEditing(null)}
        />
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {editing === null && items.length < max && (
        <button type="button" className="start" disabled={busy} onClick={() => setEditing('new')}>
          Add a {one}
        </button>
      )}
    </>
  );
}
