import { iconUrl, type NightView, placedIds, rosterPost } from '@raid/shared';
import { useState } from 'react';
import type { Send } from './Tools.tsx';

/** Shows what the rosters will look like in Discord, then posts them or updates the earlier post. */
export function PostRosters(props: { view: NightView; send: Send; onClose: () => void }) {
  const { view, send, onClose } = props;
  const [busy, setBusy] = useState(false);
  const { night } = view;
  const { ready, sent } = view.officer?.discordPost ?? { ready: false, sent: null };
  const post = rosterPost(view);
  const placed = placedIds(view.rosters);
  const notComing = [...view.gone, ...view.signups.filter((p) => p.status === 'absent')].filter(
    (p) => placed.has(p.id),
  );

  async function submit() {
    setBusy(true);
    const worked = await send('POST', `nights/${night.id}/rosters/post`, {
      nightVersion: view.nightVersion,
      rostersVersion: view.rostersVersion,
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
        {post.raids.map((raid) => (
          <section key={raid.name} aria-label={`${raid.name} in Discord`}>
            <h3>{raid.name}</h3>
            <p>{raid.about}</p>
            <div className="discord-groups">
              {raid.groups.map((group) => (
                <div key={group.name}>
                  <h4>{group.name}</h4>
                  <ul>
                    {group.people.map((p, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: two people can share a name
                      <li key={i}>
                        {p.icon && <img src={iconUrl(p.icon)} alt="" title={p.spec ?? ''} />}
                        {p.name}
                        {!p.icon && p.spec && ` (${p.spec})`}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            {raid.pugs && <p className="muted">Open for pugs: {raid.pugs}</p>}
          </section>
        ))}
      </div>
      <div className="row">
        <button type="button" className="main" disabled={busy} onClick={submit}>
          {busy ? 'Posting…' : sent ? 'Update post' : 'Post rosters'}
        </button>
        {close}
      </div>
    </section>
  );
}
