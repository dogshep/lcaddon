import { byGame, type HomeView, type Trophy } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf, officerKey, reviewerKey } from '../api.ts';
import { monthName, plural, raidDate, raidTime } from '../format.ts';

function Night({ night }: { night: HomeView['nights'][number] }) {
  return (
    <li>
      <a className="title" href={`/night/${night.id}`}>
        {night.title}
      </a>
      <span>
        {raidDate(night.startTime)}, {raidTime(night.startTime)}
      </span>
      {night.signedUp !== null && (
        <span>{plural(night.signedUp, 'person', 'people')} signed up</span>
      )}
      <span className="links">
        {night.eventId && (
          <a
            href={`https://raid-helper.xyz/event/${night.eventId}`}
            target="_blank"
            rel="noreferrer"
          >
            Sign up
          </a>
        )}
        {night.sheets.map((sheet) => (
          <a
            key={sheet.id}
            href={`https://softres.it/raid/${sheet.id}`}
            target="_blank"
            rel="noreferrer"
          >
            Reserve loot{night.sheets.length > 1 && ` for ${sheet.raids.join(', ')}`}
          </a>
        ))}
      </span>
    </li>
  );
}

function TrophyLine({ trophy }: { trophy: Trophy }) {
  const about = [trophy.detail, trophy.month && monthName(trophy.month)].filter(Boolean).join('. ');
  return (
    <li>
      <span>{trophy.title}</span>
      <strong>{trophy.result}</strong>
      {(about || trophy.url) && (
        <span className="muted">
          {about}
          {about && trophy.url && '. '}
          {trophy.url && <a href={trophy.url}>See the log</a>}
        </span>
      )}
    </li>
  );
}

/** Reads the signups again, because nobody may have had a raid page open for a while. */
async function withFreshCounts(view: HomeView): Promise<HomeView> {
  const nights = view.nights.filter((n) => n.eventId);
  if (nights.length === 0) return view;
  await Promise.allSettled(nights.map((n) => api('POST', `nights/${n.id}/refresh`)));
  return api<HomeView>('GET', 'home');
}

/** The guild's front door, for anyone. */
export function Home() {
  const [view, setView] = useState<HomeView | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<HomeView>('GET', 'home').then(
      (saved) => {
        setView(saved);
        withFreshCounts(saved).then(setView, () => {});
      },
      (problem) => setError(messageOf(problem)),
    );
  }, []);

  const games = byGame(view?.trophies ?? []);
  return (
    <main className="narrow guild">
      <header>
        {(officerKey() || reviewerKey()) && (
          <a className="tools" href="/raids">
            Raid tools
          </a>
        )}
        <img src="/logo.png" alt="" width="192" height="192" />
        <h1>Last Call</h1>
      </header>
      <nav className="guild-links" aria-label="Guild links">
        {view?.links.map((link) => (
          <a key={`${link.name} ${link.url}`} href={link.url}>
            {link.name}
          </a>
        ))}
        <a href="/loot">Loot history</a>
        <a href="/consumes">Consumes</a>
        <a href="/help">How to join</a>
      </nav>
      <section className="panel stack" aria-label="Upcoming raids">
        <h2>Upcoming raids</h2>
        {error && <p role="alert">{error}</p>}
        {!view && !error && <p className="muted">Loading…</p>}
        {view?.nights.length === 0 && (
          <p className="muted">Nothing is planned yet. New raids will be listed here.</p>
        )}
        {view && view.nights.length > 0 && (
          <ul className="upcoming">
            {view.nights.map((night) => (
              <Night key={night.id} night={night} />
            ))}
          </ul>
        )}
      </section>
      {games.length > 0 && (
        <section className="panel stack" aria-label="Trophy case">
          <h2>Trophy case</h2>
          {games.map((game) => (
            <div key={game.id}>
              <h3>{game.name}</h3>
              <ul className="trophies">
                {game.trophies.map((trophy) => (
                  <TrophyLine key={JSON.stringify(trophy)} trophy={trophy} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      <section className="panel stack">
        <h2>Not in our Discord yet?</h2>
        <p>
          Whisper any Last Call officer in the game and ask for a Discord invite. In a pug we're
          running right now? Ask the raid leader.
        </p>
      </section>
    </main>
  );
}
