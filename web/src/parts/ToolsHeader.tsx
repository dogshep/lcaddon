import { officerKey } from '../api.ts';
import { useMedia, wideScreen } from '../media.ts';
import { MoreMenu } from './MoreMenu.tsx';

const PAGES = [
  { href: '/raids', label: 'Raid nights' },
  { href: '/schedule', label: 'Weekly raids' },
  { href: '/loot', label: 'Loot' },
  { href: '/attendance', label: 'Attendance' },
  { href: '/consumes', label: 'Consumes' },
  { href: '/jobs', label: 'Job lists' },
  { href: '/activity', label: 'Activity' },
  { href: '/settings', label: 'Settings' },
];

/** The title of an officer page, with the way to all the others. Raiders only get the title. */
export function ToolsHeader({ title }: { title: string }) {
  const wide = useMedia(wideScreen);
  if (!officerKey()) return <h1>{title}</h1>;
  if (!wide) {
    return (
      <header className="tools-head">
        <h1>{title}</h1>
        <nav aria-label="Raid tools">
          <MoreMenu
            label="Menu"
            groups={[
              { title: null, items: PAGES.map((p) => ({ ...p, current: p.label === title })) },
            ]}
          />
        </nav>
      </header>
    );
  }
  return (
    <header className="tools-head">
      <nav className="tools-nav" aria-label="Raid tools">
        {PAGES.map(({ href, label }) => (
          <a
            key={href}
            className="tool-link"
            href={href}
            aria-current={label === title ? 'page' : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
      <h1>{title}</h1>
    </header>
  );
}
