import { type KeyboardEvent, type ReactNode, useRef } from 'react';

export type ListId = 'reserves' | 'signups' | 'jobs' | 'loot';

export interface NightList {
  id: ListId;
  label: string;
  count?: number;
  /** What needs an officer's attention in this list. */
  alert?: string | null;
  content: ReactNode;
}

const tabId = (id: ListId) => `${id}-tab`;

/** The buttons that choose a list. They keep one place at the top of the screen. */
export function ListButtons(props: {
  lists: NightList[];
  shown: ListId;
  onShow: (id: ListId) => void;
}) {
  const { lists, shown, onShow } = props;
  const tabs = useRef<HTMLDivElement>(null);
  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = lists.findIndex((l) => l.id === shown);
    const next = lists[(at + step + lists.length) % lists.length];
    if (!next) return;
    onShow(next.id);
    tabs.current?.querySelector<HTMLElement>(`#${tabId(next.id)}`)?.focus();
  };
  return (
    <div className="list-tabs" role="tablist" aria-label="Lists" ref={tabs} onKeyDown={move}>
      {lists.map(({ id, label, count, alert }) => (
        <button
          key={id}
          id={tabId(id)}
          type="button"
          className="list-tab"
          role="tab"
          aria-selected={id === shown}
          aria-controls={`${id}-list`}
          tabIndex={id === shown ? 0 : -1}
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

/** One box below the rosters that shows one of the night's lists at a time. */
export function NightLists({ lists, shown }: { lists: NightList[]; shown: ListId }) {
  return (
    <div className="list-box">
      {/* Every list stays on the page, so nothing half-typed is lost by looking at another. */}
      {lists.map(({ id, content }) => (
        <div
          key={id}
          id={`${id}-list`}
          role="tabpanel"
          aria-labelledby={tabId(id)}
          hidden={id !== shown}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
