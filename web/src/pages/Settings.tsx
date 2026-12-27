import { BUFFS, RAID_TYPES, type SettingsView, type Targets } from '@raid/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { DiscordForm } from '../parts/DiscordForm.tsx';
import { GuildLinks } from '../parts/GuildLinks.tsx';
import { Officers } from '../parts/Officers.tsx';
import { RangeFields } from '../parts/RaidsForm.tsx';
import { Trophies } from '../parts/Trophies.tsx';

function GoogleSheet(props: { settings: SettingsView; onSaved: (s: SettingsView) => void }) {
  const { version, google } = props.settings;
  const [link, setLink] = useState(google.link ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      props.onSaved(await api<SettingsView>('PATCH', 'settings', { version, googleLink: link }));
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  return (
    <form className="panel stack" onSubmit={save}>
      <h2>Google Sheet</h2>
      {google.email ? (
        <>
          <p>
            Each raid night gets its own tab, which follows its signups, reserves and saved rosters.
            Share the sheet with <strong className="name">{google.email}</strong> as an Editor, then
            paste its link here.
          </p>
          <label>
            Google Sheet link
            <input
              value={link}
              placeholder="https://docs.google.com/spreadsheets/d/…"
              onChange={(e) => setLink(e.target.value)}
            />
          </label>
          {error && (
            <p className="problem" role="alert">
              {error}
            </p>
          )}
          {google.link && <p role="status">Connected.</p>}
          <button type="submit" className="start" disabled={busy}>
            {busy ? 'Checking…' : 'Save Google Sheet'}
          </button>
        </>
      ) : (
        <p>
          This is not set up yet. The{' '}
          <a href="https://github.com/dogshep/lcaddon/blob/main/docs/google-sheet-setup.md">
            setup steps
          </a>{' '}
          take about ten minutes, once.
        </p>
      )}
    </form>
  );
}

export function SettingsPage() {
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [items, setItems] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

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

  const change = (type: string, targets: Targets) =>
    settings && setSettings({ ...settings, targets: { ...settings.targets, [type]: targets } });

  return (
    <main className="narrow">
      <header className="top">
        <h1>Settings</h1>
        <a href="/raids">All raid nights</a>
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
          <GuildLinks settings={settings} onSaved={setSettings} />
          <Trophies />
          <DiscordForm settings={settings} onSaved={setSettings} />
          <GoogleSheet key={settings.version} settings={settings} onSaved={setSettings} />
          <Officers
            onSharedOff={() =>
              api<SettingsView>('GET', 'settings').then(setSettings, (e) => setError(messageOf(e)))
            }
          />
        </>
      )}
    </main>
  );
}
