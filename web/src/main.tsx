import '@fontsource/tilt-neon/latin-400.css';
import { createRoot } from 'react-dom/client';
import {
  ApiError,
  api,
  forgetOfficerKey,
  officerKey,
  saveOfficerKey,
  saveReviewerKey,
} from './api.ts';
import { ActivityPage } from './pages/Activity.tsx';
import { AttendancePage } from './pages/Attendance.tsx';
import { ConsumesPage } from './pages/Consumes.tsx';
import { HelpPage } from './pages/Help.tsx';
import { Home } from './pages/Home.tsx';
import { JobListsPage } from './pages/JobLists.tsx';
import { LootPage } from './pages/Loot.tsx';
import { NamesPage } from './pages/Names.tsx';
import { NightPage } from './pages/Night.tsx';
import { RaidToolsPage } from './pages/RaidTools.tsx';
import { SchedulePage } from './pages/Schedule.tsx';
import { SettingsPage } from './pages/Settings.tsx';
import './styles.css';

const nightId = location.pathname.match(/^\/night\/([^/]+)/)?.[1];

/** Null for the home page, which has its own large logo. */
function innerPage() {
  const [, first] = location.pathname.split('/');
  if (first === 'activity') return <ActivityPage />;
  if (first === 'attendance') return <AttendancePage />;
  if (first === 'consumes') return <ConsumesPage />;
  if (first === 'loot') return <LootPage />;
  if (first === 'names') return <NamesPage />;
  if (first === 'jobs') return <JobListsPage />;
  if (first === 'schedule') return <SchedulePage />;
  if (first === 'settings') return <SettingsPage />;
  if (first === 'help') return <HelpPage />;
  if (first === 'raids' || first === 'officer') return <RaidToolsPage />;
  return null;
}

// A private link carries its key after the #, which browsers never send to a server.
const key = location.hash.match(/^#key=([\w-]+)$/)?.[1];
if (key && location.pathname === '/officer') {
  saveOfficerKey(key);
  history.replaceState(null, '', '/raids');
}
if (key && location.pathname === '/review') {
  saveReviewerKey(key);
  history.replaceState(null, '', '/raids');
  // A removed officer can become a reviewer, and the old link must not stand in the way.
  if (officerKey()) {
    api('GET', 'officers').catch((problem) => {
      if (!(problem instanceof ApiError) || problem.status !== 401) return;
      forgetOfficerKey();
      location.reload();
    });
  }
}

const root = document.getElementById('root');
if (root) {
  const inner = innerPage();
  createRoot(root).render(
    // A raid night needs the room, so its logo is beside its title.
    nightId ? (
      <NightPage id={nightId} />
    ) : inner ? (
      <>
        <div className="brand">
          <a href="/" className="home">
            <img src="/logo.png" alt="" width="64" height="64" />
            Last Call
          </a>
          <a href="/help" className="help">
            Help
          </a>
        </div>
        {inner}
      </>
    ) : (
      <Home />
    ),
  );
}
