import { BUFFS, RAID_TYPES, type SettingsView, type Targets } from '@raid/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api, messageOf, officerLink, saveOfficerKey } from '../api.ts';
import { DiscordForm } from '../parts/DiscordForm.tsx';
import { RangeFields } from '../parts/RaidsForm.tsx';

export function SettingsPage() {
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [items, setItems] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState('');

  useEffect(() => {
    api<SettingsView>('GET', 'settings').then(
      (s) => {
        setSettings(s);
        setItems(s.importantItems.join('\n'));
      },
      (problem) => setError(messageOf(problem)),
    );
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setNote('');
    setError('');
    try {
      const saved = await api<SettingsView>('PATCH', 'settings', {
        version: settings?.version,
        targets: settings?.targets,
        importantItems: items
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
      });
      setSettings(saved);
      setNote('Saved. New raid nights will use these numbers.');
    } catch (problem) {
      setError(messageOf(problem));
    }
  }

  async function replaceLink() {
    setAsking(false);
    setError('');
    try {
      const { key } = await api<{ key: string }>('POST', 'settings/officer-link');
      saveOfficerKey(key);
      setLink(officerLink(key));
      setSettings(await api<SettingsView>('GET', 'settings'));
    } catch (problem) {
      setError(messageOf(problem));
    }
  }

  const change = (type: string, targets: Targets) =>
    settings && setSettings({ ...settings, targets: { ...settings.targets, [type]: targets } });

  return (
    <main className="narrow">
      <header className="top">
        <h1>Settings</h1>
        <a href="/">All raid nights</a>
      </header>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {settings && (
        <>
          <form className="stack" onSubmit={save}>
            {RAID_TYPES.map((type) => {
              const targets = settings.targets[type.id];
              if (!targets) return null;
              return (
                <fieldset key={type.id} className="panel stack">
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
              <textarea rows={5} value={items} onChange={(e) => setItems(e.target.value)} />
            </label>
            <button type="submit" className="main start">
              Save settings
            </button>
            {note && <p role="status">{note}</p>}
          </form>
          <DiscordForm settings={settings} onSaved={setSettings} />
          <section className="panel stack">
            <h2>Officer link</h2>
            <p>Anyone with this link can change rosters. Replace it if it gets out.</p>
            {link ? (
              <>
                <p role="status">The old link no longer works. Send this one to your officers:</p>
                <input readOnly aria-label="New officer link" value={link} />
                <button
                  type="button"
                  className="start"
                  onClick={() => navigator.clipboard.writeText(link)}
                >
                  Copy link
                </button>
              </>
            ) : asking ? (
              <div className="row">
                <button type="button" className="danger" onClick={replaceLink}>
                  Replace it now
                </button>
                <button type="button" className="quiet" onClick={() => setAsking(false)}>
                  Keep the old one
                </button>
              </div>
            ) : (
              <button type="button" className="start" onClick={() => setAsking(true)}>
                Replace officer link
              </button>
            )}
          </section>
        </>
      )}
    </main>
  );
}
