import { type NightView, placedIds, rosterPost, rosterWords } from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import type { Send } from './Tools.tsx';

/** Shows what the rosters will look like in Discord, then posts them or updates the earlier post. */
export function PostRosters(props: { view: NightView; send: Send; onClose: () => void }) {
  const { view, send, onClose } = props;
  const [busy, setBusy] = useState(false);
  const [picture, setPicture] = useState('');
  const [error, setError] = useState('');
  const { night, nightVersion, rostersVersion } = view;
  const { ready, sent } = view.officer?.discordPost ?? { ready: false, sent: null };
  const post = rosterPost(view);
  const placed = placedIds(view.rosters);
  const notComing = [...view.gone, ...view.signups.filter((p) => p.status === 'absent')].filter(
    (p) => placed.has(p.id),
  );

  // Signups can change too, and with them someone's name or spec.
  const shown = JSON.stringify([nightVersion, rostersVersion, post]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: draws again when what it shows changes
  useEffect(() => {
    if (!ready) return;
    let current = true;
    setPicture('');
    setError('');
    api<{ png: string }>('GET', `nights/${night.id}/rosters/picture`).then(
      ({ png }) => current && setPicture(png),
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
      siteUrl: location.origin,
    });
    setBusy(false);
    if (worked) onClose();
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
          take about five minutes, once. Until then, use Copy link for raiders and paste it in
          Discord.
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
      {notComing.length > 0 && (
        <p className="warn">
          On a roster but no longer coming: {notComing.map((p) => p.name).join(', ')}
        </p>
      )}
      <div className="discord-post">
        <p>
          <strong>{post.title}</strong>
          <br />
          {post.status} <a href={`/night/${night.id}`}>Open the raid page</a>
        </p>
        {picture ? (
          <img src={`data:image/png;base64,${picture}`} alt={rosterWords(post)} />
        ) : (
          <p role={error ? 'alert' : 'status'}>{error || 'Drawing the picture…'}</p>
        )}
      </div>
      <div className="row">
        <button type="button" className="main" disabled={busy || !picture} onClick={submit}>
          {busy ? 'Posting…' : sent ? 'Update post' : 'Post rosters'}
        </button>
        {close}
      </div>
    </section>
  );
}
