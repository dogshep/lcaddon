import type { ReactNode } from 'react';
import { paneId, type Tab, tabId } from './Tabs.tsx';

export type ListId = 'reserves' | 'signups' | 'jobs' | 'loot';
export type TabId = ListId | 'rosters';

export interface NightList extends Tab<ListId> {
  content: ReactNode;
}

/**
 * The night's lists, one at a time. Every list stays on the page, so nothing half-typed is lost and
 * each is still scrolled to the same place after looking at another.
 */
export function NightLists({ lists, shown }: { lists: NightList[]; shown: TabId | null }) {
  return lists.map(({ id, content }) => (
    <div
      key={id}
      id={paneId(id)}
      className={id === shown ? 'pane' : 'pane off'}
      role="tabpanel"
      aria-labelledby={tabId(id)}
    >
      {content}
    </div>
  ));
}
