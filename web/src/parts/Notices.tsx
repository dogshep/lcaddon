import type { ReactNode } from 'react';
import type { Notice } from '../night-line.ts';

type Retry = (what: NonNullable<Notice['retry']>) => void;

/** One notice as a sentence, with its links. */
export function NoticeText(props: { notice: Notice; busy: boolean; onRetry: Retry }) {
  const { lead, text, link, retry } = props.notice;
  return (
    <>
      {lead && <a href={lead.href}>{lead.label}</a>} {text}{' '}
      {link && (
        <a href={link.href} target="_blank" rel="noreferrer">
          {link.label}
        </a>
      )}
      {retry && (
        <button
          type="button"
          className="link"
          disabled={props.busy}
          onClick={() => props.onRetry(retry)}
        >
          Try again
        </button>
      )}
    </>
  );
}

/** Every notice in full, for when the line under the title has room for only one. */
export function Notices(props: {
  notices: Notice[];
  busy: boolean;
  onRetry: Retry;
  onClose: () => void;
  /** How old the data is, which a notice takes off the line. */
  age: ReactNode;
}) {
  const { notices, busy, onRetry, onClose, age } = props;
  return (
    <section className="panel stack" aria-label="Notices">
      <div className="top">
        <h2>Notices</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      {notices.length === 0 && <p>Nothing else needs attention.</p>}
      {notices.map((n) => (
        <p key={n.id} className="problem">
          <NoticeText notice={n} busy={busy} onRetry={onRetry} />
        </p>
      ))}
      <p className="muted">{age}</p>
    </section>
  );
}
