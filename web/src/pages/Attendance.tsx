import { useState } from 'react';
import { AttendanceEveryone } from '../parts/AttendanceEveryone.tsx';
import { AttendanceNights } from '../parts/AttendanceNights.tsx';
import { paneId, Tabs, tabId } from '../parts/Tabs.tsx';
import { ToolsHeader } from '../parts/ToolsHeader.tsx';

const TABS = [
  { id: 'everyone', label: 'Everyone' },
  { id: 'nights', label: 'By night' },
] as const;

export function AttendancePage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('everyone');
  return (
    <main className="tools attendance">
      <ToolsHeader title="Attendance" />
      <div className="page-tabs">
        <Tabs tabs={[...TABS]} shown={tab} label="Attendance" onShow={setTab} />
      </div>
      <div id={paneId(tab)} role="tabpanel" aria-labelledby={tabId(tab)}>
        {tab === 'everyone' ? <AttendanceEveryone /> : <AttendanceNights />}
      </div>
    </main>
  );
}
