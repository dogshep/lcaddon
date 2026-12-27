import type { NightSummary } from '@raid/shared';
import { useEffect, useState } from 'react';
import { ApiError, api, forgetOfficerKey, messageOf, officerKey } from '../api.ts';
import { raidDate, raidTime } from '../format.ts';
import { NewNight } from './NewNight.tsx';

/** Posts any weekly raid that is due, in case the automatic check is late. */
async function catchUp(): Promise<boolean> {
  let posted = 0;
  for (let i = 0; i < 5; i++) {
    const result = await api<{ posted: number; more: boolean }>('POST', 'schedule/run');
    posted += result.posted;
    if (!result.more) break;
  }
  return posted > 0;
}

const NightList = ({ nights }: { nights: NightSummary[] }) => (
  <ul className="nights">
    {nights.map((n) => (
      <li key={n.id}>
        <a href={`/night/${n.id}`}>{n.title}</a>
        <span className="muted">
          {raidDate(n.startTime)}, {raidTime(n.startTime)}
          {n.status === 'locked' && ', locked'}
        </span>
      </li>
    ))}
  </ul>
);

export function Home() {
  const [nights, setNights] = useState<NightSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!officerKey()) return;
    api<NightSummary[]>('GET', 'nights').then(
      async (list) => {
        setNights(list);
        // The weekly raids page shows what went wrong, so this page stays quiet.
        if (await catchUp().catch(() => false)) {
          await api<NightSummary[]>('GET', 'nights').then(setNights, () => {});
        }
      },
      (problem) => {
        if (problem instanceof ApiError && problem.status === 401) {
          forgetOfficerKey();
          setError('Your officer link has been replaced. Ask another officer for the new one.');
        } else setError(messageOf(problem));
      },
    );
  }, []);

  if (!officerKey() || error) {
    return (
      <main className="narrow">
        <h1>Raid planner</h1>
        <p role={error ? 'alert' : undefined}>
          {error ||
            'To see your raid, open the link an officer posted. Officers use their own link.'}
        </p>
      </main>
    );
  }
  return (
    <main className="narrow">
      <header className="top">
        <h1>Raid planner</h1>
        <nav className="links">
          <a href="/schedule">Weekly raids</a>
          <a href="/settings">Settings</a>
        </nav>
      </header>
      <NewNight nights={nights ?? []} />
      <section>
        <h2>Raid nights</h2>
        {!nights && <p className="muted">Loading…</p>}
        {nights?.length === 0 && <p className="muted">The nights you plan will be listed here.</p>}
        <NightList nights={(nights ?? []).filter((n) => n.status !== 'finished').reverse()} />
      </section>
      {nights?.some((n) => n.status === 'finished') && (
        <section>
          <h2>Finished nights</h2>
          <NightList nights={nights.filter((n) => n.status === 'finished')} />
        </section>
      )}
    </main>
  );
}
