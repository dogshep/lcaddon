import type { ReactNode } from 'react';
import { plural } from '../format.ts';
import type { NightLine } from '../night-line.ts';

/**
 * The one line under a night's title. It always has the same height, so whatever it says, nothing
 * below it moves.
 */
export function StatusLine(props: {
  line: NightLine;
  /** Names the buttons, for screen readers, while a person is selected. */
  picked: string | null;
  text: ReactNode;
  buttons: ReactNode;
  notices: number;
  noticesOpen: boolean;
  onNotices: () => void;
}) {
  const { line, picked, text, buttons, notices, noticesOpen, onNotices } = props;
  return (
    <div
      className={`status-line line-${line}`}
      {...(picked ? { role: 'toolbar', 'aria-label': `Change ${picked}` } : {})}
    >
      <p className="line-text" role={line === 'failed' ? 'alert' : 'status'}>
        {text}
      </p>
      {notices > 0 && (
        <button
          type="button"
          className="notice-count"
          aria-expanded={noticesOpen}
          onClick={onNotices}
        >
          {plural(notices, 'notice', 'notices')}
        </button>
      )}
      {buttons}
    </div>
  );
}
