import {
  jobsPost,
  jobsWords,
  matchPeople,
  type NightView,
  placedIds,
  raidNotes,
  rosterPost,
  rosterWords,
  withoutReservesIn,
} from '@raid/shared';
import { Fragment, useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { plural } from '../format.ts';
import type { Send } from './Tools.tsx';

/** Shows what the rosters will look like in Discord, then posts them or updates the earlier post. */
export function PostRosters(props: {
  view: NightView;
  send: Send;
  onPosted: () => void;
  onClose: () => void;
}) {
  const { view, send, onPosted, onClose } = props;
  const [busy, setBusy] = useState(false);
  const [picture, setPicture] = useState('');
  const [jobsPicture, setJobsPicture] = useState<string | null>(null);
  const [error, setError] = useState('');
  const { night, nightVersion, rostersVersion } = view;
  const { ready, sent } = view.officer?.discordPost ?? { ready: false, sent: null };
  const post = rosterPost(view);
  const jobs = jobsPost(view);
  const placed = placedIds(view.rosters);
  const notComing = [...view.gone, ...view.signups.filter((p) => p.status === 'absent')].filter(
    (p) => placed.has(p.id),
  );

  // A last look at what the raid cards warn about, which the picture doesn't spell out.
  const byId = new Map(
    matchPeople([...view.signups, ...view.gone], [], {}).people.map((p) => [p.id, p]),
  );
  const short = night.raids.flatMap((raid) => {
    const members = (view.rosters.slots[raid.id] ?? []).flatMap((s) => {
      const person = s && byId.get(s.id);
      return person ? [person] : [];
    });
    const { tanksShort, healersShort } = raidNotes(raid, members);
    const missing = [
      tanksShort > 0 && plural(tanksShort, 'tank'),
      healersShort > 0 && plural(healersShort, 'healer'),
    ].filter(Boolean);
    return missing.length > 0 ? [`${raid.name} is short ${missing.join(' and ')}.`] : [];
  });

  const unmatched = post.raids.some((raid) => withoutReservesIn(raid).length > 0)
    ? view.sheets.flatMap((sheet) =>
        matchPeople([...view.signups, ...view.gone], sheet.reserves, view.matches).unmatched.map(
          (x) => x.character,
        ),
      )
    : [];

  // Signups can change too, and with them someone's name or spec.
  const shown = JSON.stringify([nightVersion, rostersVersion, post, view.jobs]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: draws again when what it shows changes
  useEffect(() => {
    if (!ready) return;
    let current = true;
    setPicture('');
    setError('');
    api<{ png: string; jobsPng: string | null }>('GET', `nights/${night.id}/rosters/picture`).then(
      ({ png, jobsPng }) => {
        if (!current) return;
        setPicture(png);
        setJobsPicture(jobsPng);
      },
      (problem) => current && setError(messageOf(problem)),
    );
    return () => {
      current = false;
    };
  }, [night.id, ready, shown]);

  async function submit() {
    setBusy(true);
    const worked = await send('POST', `nights/${night.id}/rosters/post`, {
      nightVersion,
      rostersVersion,
      jobs: Object.fromEntries(Object.entries(view.jobs).map(([raid, j]) => [raid, j.version])),
      siteUrl: location.origin,
    });
    setBusy(false);
    if (worked) onPosted();
  }

  const close = (
    <button type="button" disabled={busy} onClick={onClose}>
      {ready ? 'Cancel' : 'Close'}
    </button>
  );

  if (!ready) {
    return (
      <section className="panel stack" aria-label="Post rosters to Discord">
        <h2>Post rosters to Discord</h2>
        <p>
          This is not set up yet. The{' '}
          <a href="https://github.com/dogshep/lcaddon/blob/main/docs/azure-setup.md#let-the-planner-post-rosters">
            setup steps
          </a>{' '}
          take about five minutes, once. Until then, use Copy link for raiders, under More, and
          paste it in Discord.
        </p>
        <div className="row">{close}</div>
      </section>
    );
  }

  return (
    <section className="panel stack" aria-label="Post rosters to Discord">
      <h2>{sent ? 'Update the rosters in Discord' : 'Post rosters to Discord'}</h2>
      <p>
        {sent
          ? 'This replaces what the earlier post says.'
          : night.eventId
            ? "This goes where the night's signup is."
            : "This night has no signup, so this goes in the webhook's own channel or forum."}{' '}
        Nobody is pinged.
      </p>
      {short.length > 0 && <p className="warn">Check before you post. {short.join(' ')}</p>}
      {notComing.length > 0 && (
        <p className="warn">
          On a roster but no longer coming: {notComing.map((p) => p.name).join(', ')}
        </p>
      )}
      {unmatched.length > 0 && (
        <p className="warn">
          An X means no soft reserves. These reserves are not matched to a signup:{' '}
          {unmatched.join(', ')}. If one belongs to someone with an X, match them first on the
          Signups list, under Reserved but not signed up.
        </p>
      )}
      <div className="discord-post">
        <p>
          <strong>{post.title}</strong>
          <br />
          {post.status}
          {post.loot && (
            <>
              <br />
              {post.loot}
            </>
          )}
          {post.sheets.map(({ url, raids }) => (
            <Fragment key={url}>
              <br />
              <a href={url} target="_blank" rel="noreferrer">
                Pick or change your soft reserves{raids && ` (${raids})`}
              </a>
            </Fragment>
          ))}
          <br />
          <a href={`/night/${night.id}`}>Open the raid page</a>
          <br />
          Last updated just now
        </p>
        {picture ? (
          <img src={`data:image/png;base64,${picture}`} alt={rosterWords(post)} />
        ) : (
          <p role={error ? 'alert' : 'status'}>{error || 'Drawing the picture…'}</p>
        )}
      </div>
      {jobs && picture && jobsPicture && (
        <>
          <p>The boss jobs go in a second message below it.</p>
          <div className="discord-post">
            <p>
              <strong>Boss jobs for {jobs.title}</strong>
              <br />
              Type your name on <a href={`/night/${night.id}`}>the raid page</a> to see only yours.
            </p>
            <img src={`data:image/png;base64,${jobsPicture}`} alt={jobsWords(jobs)} />
          </div>
        </>
      )}
      <div className="row">
        <button type="button" className="main" disabled={busy || !picture} onClick={submit}>
          {busy ? 'Posting…' : sent ? 'Update post' : 'Post rosters'}
        </button>
        {close}
      </div>
    </section>
  );
}
