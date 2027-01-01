import { BUFFS, RAID_TYPES, type SettingsView, type Targets } from '@raid/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { RangeFields } from './RaidsForm.tsx';

interface Draft {
  targets: Record<string, Targets>;
  items: string;
  /** The settings this officer started from. */
  from: SettingsView;
}

const same = (a: SettingsView, b: SettingsView) =>
  JSON.stringify([a.targets, a.importantItems]) === JSON.stringify([b.targets, b.importantItems]);

/** The tanks, healers, buffs and loot that new raid nights start with. */
export function RaidSettings(props: {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
}) {
  const { settings, onSaved } = props;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const now = draft ?? {
    targets: settings.targets,
    items: settings.importantItems.join('\n'),
    from: settings,
  };
  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [draft]);
  const change = (type: string, targets: Targets) =>
    setDraft({ ...now, targets: { ...now.targets, [type]: targets } });

  async function save(e: FormEvent) {
    e.preventDefault();
    for (const type of RAID_TYPES) {
      for (const role of ['tanks', 'healers'] as const) {
        const range = now.targets[type.id]?.[role];
        if (range && range.max !== null && range.max < range.min) {
          setNote('');
          setError(`${type.name} ${role}: the second number can’t be smaller than the first.`);
          return;
        }
      }
    }
    setBusy(true);
    setNote('');
    setError('');
    try {
      const saved = await api<SettingsView>('PATCH', 'settings', {
        // Saving another tab gives a new version. Only another officer's raid numbers should stop this.
        version: same(now.from, settings) ? settings.version : now.from.version,
        targets: now.targets,
        importantItems: now.items
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
      });
      onSaved(saved);
      setDraft(null);
      setNote('Saved. New raid nights will use these numbers.');
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  return (
    <form className="stack" onSubmit={save}>
      <div className="side-by-side">
        {RAID_TYPES.map((type) => {
          const targets = now.targets[type.id];
          if (!targets) return null;
          return (
            <fieldset key={type.id} className="panel stack" disabled={busy}>
              <legend>{type.name}</legend>
              <div className="ranges">
                <RangeFields
                  label="Tanks"
                  value={targets.tanks}
                  onChange={(tanks) => change(type.id, { ...targets, tanks })}
                />
                <RangeFields
                  label="Healers"
                  value={targets.healers}
                  onChange={(healers) => change(type.id, { ...targets, healers })}
                />
              </div>
              <details>
                <summary>Buffs every raid should have ({targets.buffs.length})</summary>
                <div className="checks">
                  {BUFFS.map((b) => (
                    <label key={b.id}>
                      <input
                        type="checkbox"
                        checked={targets.buffs.includes(b.id)}
                        onChange={(e) =>
                          change(type.id, {
                            ...targets,
                            buffs: e.target.checked
                              ? [...targets.buffs, b.id]
                              : targets.buffs.filter((x) => x !== b.id),
                          })
                        }
                      />
                      {b.name}
                    </label>
                  ))}
                </div>
              </details>
            </fieldset>
          );
        })}
        <label className="panel">
          Loot to spread first
          <span className="muted">
            One item per line. Part of a name works, such as the shared ending of a tier set.
          </span>
          <textarea
            rows={5}
            disabled={busy}
            value={now.items}
            onChange={(e) => setDraft({ ...now, items: e.target.value })}
          />
        </label>
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="main start" disabled={busy}>
        Save raid settings
      </button>
      {draft && !busy && <p className="warn">Not saved yet.</p>}
      {note && <p role="status">{note}</p>}
    </form>
  );
}
