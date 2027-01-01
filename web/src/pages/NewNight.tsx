import type { NightSummary, SettingsView } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { PasteNight } from '../parts/PasteNight.tsx';
import { PostNight } from '../parts/PostNight.tsx';
import { newRaid, type RaidDraft } from '../parts/RaidsForm.tsx';

const PRESETS: { name: string; title: string; raids: () => RaidDraft[] }[] = [
  {
    name: 'Two Hyjal raids',
    title: 'Hyjal Summit',
    raids: () => [newRaid('hyjal-summit', 'Raid 1'), newRaid('hyjal-summit', 'Raid 2')],
  },
  {
    name: "Onyxia's Lair",
    title: "Onyxia's Lair",
    raids: () => [newRaid('onyxias-lair', "Onyxia's Lair")],
  },
  {
    name: 'Barrow Deeps (10-player)',
    title: 'Barrow Deeps',
    raids: () => [1, 2, 3, 4].map((n) => newRaid('barrow-deeps', `Group ${n}`)),
  },
];

export function NewNight({ nights }: { nights: NightSummary[] }) {
  const [preset, setPreset] = useState(0);
  const [raids, setRaids] = useState(() => PRESETS[0]?.raids() ?? []);
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState<'post' | 'paste' | null>(null);

  useEffect(() => {
    // Pasting links still works without the settings.
    api<SettingsView>('GET', 'settings')
      .then(setSettings, () => {})
      .finally(() => setLoading(false));
  }, []);

  const ready = settings?.hasRaidHelperKey && settings.discord;
  // Wait for the settings, so the form never changes while someone is typing in it.
  if (loading) return <p className="muted">Loading…</p>;
  const how = picked ?? (ready ? 'post' : 'paste');

  return (
    <section className="panel stack">
      <h2>Plan a raid night</h2>
      <div className="choices">
        {PRESETS.map((p, i) => (
          <label key={p.name}>
            <input
              type="radio"
              name="preset"
              checked={preset === i}
              onChange={() => {
                setPreset(i);
                setRaids(p.raids());
              }}
            />
            {p.name}
          </label>
        ))}
      </div>
      <div className="choices">
        <label>
          <input
            type="radio"
            name="how"
            checked={how === 'post'}
            onChange={() => setPicked('post')}
          />
          Create the signup and sheet
        </label>
        <label>
          <input
            type="radio"
            name="how"
            checked={how === 'paste'}
            onChange={() => setPicked('paste')}
          />
          Paste links I already have
        </label>
      </div>
      {how === 'paste' ? (
        <PasteNight raids={raids} setRaids={setRaids} />
      ) : settings?.discord && settings.hasRaidHelperKey ? (
        <PostNight
          key={preset}
          name={PRESETS[preset]?.title ?? ''}
          channelLink={settings.discord.channelLink}
          raids={raids}
          setRaids={setRaids}
          nights={nights}
        />
      ) : (
        <p>
          To post the signup from here, first set up Discord in{' '}
          <a href="/settings#discord">Settings, under Discord &amp; Sheet</a>. Or choose{' '}
          <strong>Paste links I already have</strong> above.
        </p>
      )}
    </section>
  );
}
