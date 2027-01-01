import { type KeyboardEvent, useRef } from 'react';

export interface Tab<Id extends string = string> {
  id: Id;
  label: string;
  count?: number;
  /** What needs an officer's attention there. */
  alert?: string | null;
  /** The alert is good news. */
  good?: boolean;
}

export const tabId = (id: string) => `${id}-tab`;
export const paneId = (id: string) => `${id}-list`;

/** The buttons that choose what shows below them. They never move. */
export function Tabs<Id extends string>(props: {
  tabs: Tab<Id>[];
  /** Null while something else is open in their place. */
  shown: Id | null;
  onShow: (id: Id) => void;
  /** What the tabs are, for a screen reader. */
  label: string;
}) {
  const { tabs, shown, onShow, label: name } = props;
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
    <div className="list-tabs" role="tablist" aria-label={name} ref={row} onKeyDown={move}>
      {tabs.map(({ id, label, count, alert, good }, i) => (
        <button
          key={id}
          id={tabId(id)}
          type="button"
          className="list-tab"
          role="tab"
          aria-selected={id === shown}
          aria-controls={paneId(id)}
          tabIndex={id === shown || (shown === null && i === 0) ? 0 : -1}
          onClick={() => onShow(id)}
        >
          {label}
          {count !== undefined && <span className="muted"> {count}</span>}
          {alert && <span className={good ? 'tag good' : 'tag'}> {alert}</span>}
        </button>
      ))}
    </div>
  );
}
