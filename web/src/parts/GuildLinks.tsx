import type { SettingsView } from '@raid/shared';
import { ApiError, api } from '../api.ts';
import { type Field, ListEditor } from './ListEditor.tsx';

const FIELDS: Field[] = [
  { key: 'name', label: 'Name', hint: 'Such as Warcraft Logs', maxLength: 30 },
  { key: 'url', label: 'Address', hint: 'https://…', maxLength: 300, type: 'url' },
];

/** The links everyone sees on the home page. */
export function GuildLinks(props: {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
}) {
  const { settings, onSaved } = props;
  return (
    <section className="panel stack" aria-label="Home page links">
      <h2>Home page links</h2>
      <p className="muted">Everyone who opens the site sees these, in this order.</p>
      <ListEditor
        items={settings.links.map((x) => ({ ...x }))}
        fields={FIELDS}
        one="link"
        max={12}
        nameOf={(x) => x.name ?? ''}
        onSave={async (links) => {
          try {
            const saved = await api<SettingsView>('PATCH', 'settings', {
              version: settings.version,
              links,
            });
            // Keeps role numbers someone has typed above but not saved yet.
            onSaved({ ...settings, version: saved.version, links: saved.links });
          } catch (problem) {
            if (problem instanceof ApiError && problem.status === 409) {
              onSaved(await api<SettingsView>('GET', 'settings'));
              throw new Error(
                'Another officer just changed the settings. Check them and try again.',
              );
            }
            throw problem;
          }
        }}
      />
    </section>
  );
}
