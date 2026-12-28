import type { NightSummary, OfficersView } from '@raid/shared';
import { useEffect, useState } from 'react';
import { ApiError, api, forgetOfficerKey, messageOf, officerKey } from '../api.ts';
import { raidDate, raidTime } from '../format.ts';
import { YourName } from '../parts/YourName.tsx';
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

export function RaidToolsPage() {
  const [nights, setNights] = useState<NightSummary[] | null>(null);
  const [error, setError] = useState('');
  const [officers, setOfficers] = useState<OfficersView | null>(null);

  useEffect(() => {
    if (!officerKey()) return;
    api<NightSummary[]>('GET', 'nights').then(
      async (list) => {
        setNights(list);
        api<OfficersView>('GET', 'officers').then(setOfficers, () => {});
        // The weekly raids page shows what went wrong, so this page stays quiet.
        if (await catchUp().catch(() => false)) {
          await api<NightSummary[]>('GET', 'nights').then(setNights, () => {});
        }
      },
      (problem) => {
        if (problem instanceof ApiError && problem.status === 401) {
          forgetOfficerKey();
          setError('This officer link no longer works. Ask another officer for your own link.');
        } else setError(messageOf(problem));
      },
    );
  }, []);

  if (!officerKey() || error) {
    return (
      <main className="narrow">
        <h1>Raid tools</h1>
        <p role={error ? 'alert' : undefined}>
          {error ||
            'To see your raid, open the link an officer posted. Officers use their own link.'}
        </p>
        <p>
          <a href="/loot">See who won what</a>
        </p>
      </main>
    );
  }
  return (
    <main className="narrow">
      <header className="top">
        <h1>Raid tools</h1>
        <nav className="links">
          <a href="/schedule">Weekly raids</a>
          <a href="/loot">Loot</a>
          <a href="/attendance">Attendance</a>
          <a href="/jobs">Job lists</a>
          <a href="/activity">Activity</a>
          <a href="/settings">Settings</a>
        </nav>
      </header>
      {officers?.you === 'shared' && <YourName />}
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
