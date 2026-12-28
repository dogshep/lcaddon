import { type NightView, placedIds } from '@raid/shared';
import { useState } from 'react';
import { ago, raidDate, raidTime } from '../format.ts';

/** The night's title and status, and what officers can do with the whole night. */
export function NightHeader(props: {
  view: NightView;
  now: number;
  /** Names the change being made, or is empty. */
  busy: string;
  /** The rosters on screen have changes that are not saved. */
  unsaved: boolean;
  /** Someone is on the rosters on screen, saved or not. */
  hasRosters: boolean;
  /** The last rosters are on show. */
  comparing: boolean;
  onCompare: () => void;
  onRefresh: () => void;
  onSplit: () => void;
  onStatus: (status: 'open' | 'locked') => void;
  onFinish: () => void;
  onPost: () => void;
  onCopy: () => void;
}) {
  const { view, now, busy, unsaved, hasRosters } = props;
  const [copied, setCopied] = useState(false);
  const { night } = view;
  const officer = view.officer !== null;
  const discordPost = view.officer?.discordPost;
  const locked = night.status === 'locked';
  const finished = night.status === 'finished';
  const editable = officer && night.status === 'open';
  const signedUp = view.signups.length > 0;
  return (
    <header className="top">
      <div>
        <h1>{night.title}</h1>
        <p>
          {raidDate(night.startTime)}, {raidTime(night.startTime)}.{' '}
          {finished
            ? 'This night is finished.'
            : locked
              ? 'Rosters are final.'
              : hasRosters
                ? 'Rosters are a draft and may change.'
                : 'Rosters are not out yet.'}
        </p>
        <p className="muted">
          {view.signupsRefreshedAt
            ? `Signups read ${ago(view.signupsRefreshedAt, now)}.`
            : 'Signups have not been read yet.'}{' '}
          <button type="button" className="link" disabled={busy !== ''} onClick={props.onRefresh}>
            {busy === 'refresh' ? 'Reading…' : 'Refresh'}
          </button>
        </p>
      </div>
      {officer && (
        <div className="row">
          {editable && (
            <button
              type="button"
              className={hasRosters ? undefined : 'main'}
              disabled={busy !== '' || !signedUp}
              onClick={props.onSplit}
            >
              {busy === 'split' ? 'Splitting…' : hasRosters ? 'Split again' : 'Split into raids'}
            </button>
          )}
          {locked && (
            <>
              <button type="button" disabled={busy !== ''} onClick={() => props.onStatus('open')}>
                Unlock rosters
              </button>
              <button type="button" onClick={props.onFinish}>
                Finish night
              </button>
            </>
          )}
          {finished && (
            <button type="button" disabled={busy !== ''} onClick={() => props.onStatus('locked')}>
              Reopen night
            </button>
          )}
          {editable && hasRosters && (
            <button
              type="button"
              className={unsaved ? undefined : 'main'}
              disabled={busy !== ''}
              onClick={() => props.onStatus('locked')}
            >
              {unsaved ? 'Save and lock' : 'Lock rosters'}
            </button>
          )}
          {!finished && view.officer?.hasEarlier && (
            <button type="button" aria-expanded={props.comparing} onClick={props.onCompare}>
              {props.comparing ? 'Hide last rosters' : 'Last rosters'}
            </button>
          )}
          {!finished && placedIds(view.rosters).size > 0 && (
            // Unsaved changes would not be in the post or the copy.
            <button
              type="button"
              className={locked && !discordPost?.sent ? 'main' : undefined}
              disabled={busy !== '' || unsaved}
              onClick={props.onPost}
            >
              {discordPost?.sent ? 'Update rosters in Discord' : 'Post rosters to Discord'}
            </button>
          )}
          {!finished && placedIds(view.rosters).size > 0 && (
            <button type="button" disabled={busy !== '' || unsaved} onClick={props.onCopy}>
              Copy for addon
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(`${location.origin}/night/${night.id}`);
              setCopied(true);
            }}
          >
            {copied ? 'Link copied' : 'Copy link for raiders'}
          </button>
          {view.officer?.google && (
            <a href={view.officer.google.link} target="_blank" rel="noreferrer">
              Open Google Sheet
            </a>
          )}
          <a href={`/activity?night=${night.id}`}>Activity</a>
          <a href="/raids">All raid nights</a>
        </div>
      )}
    </header>
  );
}
