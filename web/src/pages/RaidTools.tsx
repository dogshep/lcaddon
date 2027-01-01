import type { NightSummary, OfficersView } from '@raid/shared';
import { useEffect, useState } from 'react';
import {
  ApiError,
  api,
  forgetOfficerKey,
  forgetReviewerKey,
  messageOf,
  officerKey,
  reviewerKey,
} from '../api.ts';
import { raidDate, raidTime } from '../format.ts';
import { useMedia, wideScreen } from '../media.ts';
import { sortNights } from '../nights.ts';
import { paneId, Tabs, tabId } from '../parts/Tabs.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';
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

const RECENT = 5;

function NightList({ nights, next }: { nights: NightSummary[]; next?: boolean }) {
  return (
    <ul className="night-list">
      {nights.map((n, i) => (
        <li key={n.id}>
          <a href={`/night/${n.id}`} className={next && i === 0 ? 'night-link next' : 'night-link'}>
            <span className="night-when">
              <strong>{n.title}</strong>
              <span className="muted">
                {raidDate(n.startTime)}, {raidTime(n.startTime)}
                {n.status === 'locked' && ', rosters final'}
              </span>
            </span>
            {next && i === 0 && <span className="need">Next raid</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Loot-only records are on the Loot page. */
const loadNights = async () =>
  (await api<NightSummary[]>('GET', 'nights')).filter((n) => !n.lootOnly);

function Nights({ nights, reviewer }: { nights: NightSummary[]; reviewer: boolean }) {
  const [all, setAll] = useState(false);
  const { coming, unfinished, finished } = sortNights(nights, Date.now());
  return (
    <>
      <section className="stack">
        <h2>Coming up</h2>
        {coming.length === 0 && (
          <p className="muted">
            Nothing is planned.{!reviewer && ' The nights you plan will be listed here.'}
          </p>
        )}
        <NightList nights={coming} next />
      </section>
      {unfinished.length > 0 && (
        <section className="stack">
          <h2>Not finished yet</h2>
          <NightList nights={unfinished} />
        </section>
      )}
      {finished.length > 0 && (
        <section className="stack">
          <h2>Finished</h2>
          <NightList nights={all ? finished : finished.slice(0, RECENT)} />
          {!all && finished.length > RECENT && (
            <button type="button" className="start" onClick={() => setAll(true)}>
              Show older nights
            </button>
          )}
        </section>
      )}
    </>
  );
}

export function RaidToolsPage() {
  const [nights, setNights] = useState<NightSummary[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'nights' | 'plan'>('nights');
  const wide = useMedia(wideScreen);
  const [officers, setOfficers] = useState<OfficersView | null>(null);

  useEffect(() => {
    const reviewer = reviewerKey() !== null;
    if (!officerKey() && !reviewer) return;
    loadNights().then(
      async (list) => {
        setNights(list);
        if (reviewer) return;
        api<OfficersView>('GET', 'officers').then(setOfficers, () => {});
        // The weekly raids page shows what went wrong, so this page stays quiet.
        if (await catchUp().catch(() => false)) {
          await loadNights().then(setNights, () => {});
        }
      },
      (problem) => {
        if (problem instanceof ApiError && problem.status === 401) {
          if (reviewer) {
            forgetReviewerKey();
            setError('This reviewer link no longer works. Ask an officer for a new one.');
          } else {
            forgetOfficerKey();
            setError('This officer link no longer works. Ask another officer for your own link.');
          }
        } else setError(messageOf(problem));
      },
    );
  }, []);

  const reviewer = reviewerKey() !== null;
  if ((!officerKey() && !reviewer) || error) {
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
  const list = nights ? (
    <Nights nights={nights} reviewer={reviewer} />
  ) : (
    <p className="muted">Loading…</p>
  );
  if (reviewer) {
    return (
      <main className="tools narrow">
        <ToolsHeader title="Raid nights" />
        <div className="stack">{list}</div>
      </main>
    );
  }
  /** On a narrow screen the two sides are tabs. Both stay on the page, so nothing typed is lost. */
  const side = (id: 'nights' | 'plan') =>
    wide
      ? {}
      : { id: paneId(id), role: 'tabpanel', 'aria-labelledby': tabId(id), hidden: tab !== id };
  return (
    <main className="tools">
      <ToolsHeader title="Raid nights" />
      {!wide && (
        <div className="page-tabs">
          <Tabs
            tabs={[
              { id: 'nights', label: 'Nights' },
              { id: 'plan', label: 'Plan a night' },
            ]}
            shown={tab}
            onShow={setTab}
            label="Raid nights"
          />
        </div>
      )}
      <div className="side-by-side">
        <div className="stack" {...side('nights')}>
          {list}
          {officers?.you === 'shared' && <YourName />}
        </div>
        <div {...side('plan')}>
          <NewNight nights={nights ?? []} />
        </div>
      </div>
    </main>
  );
}
