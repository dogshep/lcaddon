import { type KeyboardEvent, type ReactNode, useRef } from 'react';

export type ListId = 'reserves' | 'signups' | 'jobs' | 'loot';
export type TabId = ListId | 'rosters';

export interface NightTab {
  id: TabId;
  label: string;
  count?: number;
  /** What needs an officer's attention in this list. */
  alert?: string | null;
}

export interface NightList extends NightTab {
  id: ListId;
  content: ReactNode;
}

const tabId = (id: TabId) => `${id}-tab`;

/** The buttons that choose a list, and on a phone the rosters. They never move. */
export function ListButtons(props: {
  tabs: NightTab[];
  /** Null while something else is open in the lists' place. */
  shown: TabId | null;
  onShow: (id: TabId) => void;
}) {
  const { tabs, shown, onShow } = props;
  const row = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = tabs.findIndex((t) => t.id === shown);
    const next = tabs[(at + step + tabs.length) % tabs.length];
    if (!next) return;
    onShow(next.id);
    row.current?.querySelector<HTMLElement>(`#${tabId(next.id)}`)?.focus();
  };
  return (
    <div className="list-tabs" role="tablist" aria-label="Lists" ref={row} onKeyDown={move}>
      {tabs.map(({ id, label, count, alert }, i) => (
        <button
          key={id}
          id={tabId(id)}
          type="button"
          className="list-tab"
          role="tab"
          aria-selected={id === shown}
          aria-controls={`${id}-list`}
          tabIndex={id === shown || (shown === null && i === 0) ? 0 : -1}
          onClick={() => onShow(id)}
        >
          {label}
          {count !== undefined && <span className="muted"> {count}</span>}
          {alert && <span className="tag"> {alert}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * The night's lists, one at a time. Every list stays on the page, so nothing half-typed is lost and
 * each is still scrolled to the same place after looking at another.
 */
export function NightLists({ lists, shown }: { lists: NightList[]; shown: TabId | null }) {
  return lists.map(({ id, content }) => (
    <div
      key={id}
      id={`${id}-list`}
      className={id === shown ? 'pane' : 'pane off'}
      role="tabpanel"
      aria-labelledby={tabId(id)}
    >
      {content}
    </div>
  ));
}
