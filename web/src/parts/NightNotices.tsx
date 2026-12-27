import type { NightView } from '@raid/shared';
import { officerKey } from '../api.ts';
import { ago, raidDate } from '../format.ts';
import type { Send } from './Tools.tsx';

/** Links to the signup and sheets, and everything about the night that needs attention. */
export function NightNotices(props: {
  view: NightView;
  now: number;
  busy: boolean;
  error: string;
  send: Send;
}) {
  const { view, now, busy, error, send } = props;
  const { night } = view;
  const officer = view.officer !== null;
  const finished = night.status === 'finished';
  const discordPost = view.officer?.discordPost;
  const flagNames = (kind: string) =>
    view.flags
      .filter((f) => f.kind === kind)
      .map((f) => f.name)
      .join(', ');
  const siteProblems = [
    view.signupsError && `Raid-Helper: ${view.signupsError}.`,
    ...view.sheets.map((s) => s.error && `softres.it: ${s.error}.`),
  ].filter(Boolean);

  return (
    <>
      {!finished && (night.eventId || view.sheets.length > 0) && (
        <p className="links">
          {night.eventId && (
            <a href={`https://raid-helper.xyz/event/${night.eventId}`}>Signup on Raid-Helper</a>
          )}
          {view.sheets.map((sheet) => (
            <a key={sheet.id} href={`https://softres.it/raid/${sheet.id}`}>
              Reserve loot on softres.it
              {view.sheets.length > 1 &&
                ` (${night.raids
                  .filter((r) => r.sheetId === sheet.id)
                  .map((r) => r.name)
                  .join(', ')})`}
            </a>
          ))}
        </p>
      )}
      {officer && night.sheetMissing && (
        <p className="problem" role="alert">
          The signup was posted, but its softres.it sheet was not made. Make one on softres.it, then
          add its link to each raid under Officer tools.
        </p>
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!officer && officerKey() && (
        <p className="problem" role="alert">
          Your officer link no longer works. Ask another officer for your own link.
        </p>
      )}
      {siteProblems.length > 0 && (
        <p className="problem" role="status">
          {siteProblems.join(' ')} The page shows the last data it could read.
        </p>
      )}
      {view.flags.length > 0 && (
        <div className="problem" role="status">
          <strong>Changed since the rosters were locked</strong>
          <ul>
            {flagNames('cancelled') && <li>No longer coming: {flagNames('cancelled')}</li>}
            {flagNames('new') && <li>New signups: {flagNames('new')}</li>}
            {flagNames('changed') && <li>Changed class or spec: {flagNames('changed')}</li>}
          </ul>
        </div>
      )}
      {view.jobsFailed && (
        <p className="problem">The boss jobs could not be read. The rosters are not affected.</p>
      )}
      {view.officer?.google?.error && (
        <p className="problem" role="status">
          This night is not up to date in the Google Sheet. {view.officer.google.error}.{' '}
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => send('POST', `nights/${night.id}/google-sheet`, {})}
          >
            Try again
          </button>
        </p>
      )}
      {view.officer?.unfinished.map((n) => (
        <p key={n.id} className="problem" role="status">
          <a href={`/night/${n.id}`}>
            {n.title}, {raidDate(n.startTime)}
          </a>{' '}
          is not finished. Finish it first, so everyone stays in the raid they started this week.
        </p>
      ))}
      {discordPost?.sent && !finished && (
        <p className={discordPost.sent.changed ? 'problem' : 'muted'} role="status">
          {discordPost.sent.changed
            ? 'The rosters changed since they were posted in Discord.'
            : `Rosters posted in Discord ${ago(discordPost.sent.at, now)}.`}{' '}
          <a href={discordPost.sent.link} target="_blank" rel="noreferrer">
            Open the post
          </a>
        </p>
      )}
      {discordPost?.sent?.noIcons && !finished && (
        <p className="problem" role="status">
          Discord did not show the class icons. In the forum's permissions, turn on Use External
          Emojis for @everyone, then update the rosters in Discord.
        </p>
      )}
    </>
  );
}
