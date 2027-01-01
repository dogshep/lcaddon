import type { SettingsView } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { DiscordForm } from '../parts/DiscordForm.tsx';
import { GoogleSheet } from '../parts/GoogleSheet.tsx';
import { GuildLinks } from '../parts/GuildLinks.tsx';
import { Officers } from '../parts/Officers.tsx';
import { RaidSettings } from '../parts/RaidSettings.tsx';
import { ReminderForm } from '../parts/ReminderForm.tsx';
import { paneId, Tabs, tabId } from '../parts/Tabs.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';
import { Trophies } from '../parts/Trophies.tsx';

const TABS = [
  { id: 'raids', label: 'Raids' },
  { id: 'home', label: 'Home page' },
  { id: 'discord', label: 'Discord & Sheet' },
  { id: 'officers', label: 'Officers' },
] as const;
type TabName = (typeof TABS)[number]['id'];

/** The tab an address such as /settings#officers asks for. */
const tabInAddress = (): TabName => TABS.find((t) => `#${t.id}` === location.hash)?.id ?? 'raids';

export function SettingsPage() {
  const [settings, setSettings] = useState<SettingsView | null>(null);
  const [tab, setTab] = useState(tabInAddress);
  const [error, setError] = useState('');

  useEffect(() => {
    api<SettingsView>('GET', 'settings').then(setSettings, (problem) =>
      setError(messageOf(problem)),
    );
    const follow = () => setTab(tabInAddress());
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);

  const parts: Record<TabName, React.ReactNode> | null = settings && {
    raids: <RaidSettings settings={settings} onSaved={setSettings} />,
    home: (
      <div className="side-by-side">
        <GuildLinks settings={settings} onSaved={setSettings} />
        <Trophies />
      </div>
    ),
    discord: (
      <div className="side-by-side">
        <DiscordForm settings={settings} onSaved={setSettings} />
        <GoogleSheet settings={settings} onSaved={setSettings} />
        <ReminderForm settings={settings} onSaved={setSettings} />
      </div>
    ),
    officers: (
      <Officers
        onSharedOff={() =>
          api<SettingsView>('GET', 'settings').then(setSettings, (e) => setError(messageOf(e)))
        }
      />
    ),
  };

  return (
    <main className="tools">
      <ToolsHeader title="Settings" />
      <div className="page-tabs">
        <Tabs
          tabs={[...TABS]}
          shown={tab}
          label="Settings"
          onShow={(id) => {
            setTab(id);
            history.replaceState(null, '', `#${id}`);
          }}
        />
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {/* Every tab stays on the page, so nothing half-typed is lost. */}
      {parts &&
        TABS.map(({ id }) => (
          <div
            key={id}
            id={paneId(id)}
            role="tabpanel"
            aria-labelledby={tabId(id)}
            hidden={id !== tab}
          >
            {parts[id]}
          </div>
        ))}
    </main>
  );
}
