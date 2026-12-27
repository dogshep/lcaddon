import { marked } from 'marked';
import officerGuide from '../../../docs/officer-guide.md?raw';
import raiderGuide from '../../../docs/raider-guide.md?raw';
import { officerKey } from '../api.ts';

// The guides are our own files, built into the page, so their HTML is safe to show.
const guide = (text: string) => ({ __html: marked.parse(text, { async: false }) });

export function HelpPage() {
  return (
    <main className="narrow">
      {officerKey() && (
        <nav className="links">
          <a href="#officers">Officer guide</a>
          <a href="/raids">All raid nights</a>
        </nav>
      )}
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: see above */}
      <article className="guide" dangerouslySetInnerHTML={guide(raiderGuide)} />
      {officerKey() && (
        <article
          id="officers"
          className="guide"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: see above
          dangerouslySetInnerHTML={guide(officerGuide)}
        />
      )}
    </main>
  );
}
