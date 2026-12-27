import type { SettingsView } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';

/** Tells the planner where to post new signups. */
export function DiscordForm(props: {
  settings: SettingsView;
  onSaved: (settings: SettingsView) => void;
}) {
  const { settings, onSaved } = props;
  const [channelLink, setChannelLink] = useState(settings.discord?.channelLink ?? '');
  const [eventLink, setEventLink] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setNote('');
    setError('');
    setBusy(true);
    try {
      onSaved(
        await api<SettingsView>('POST', 'settings/discord', {
          channelLink,
          eventLink,
          siteUrl: location.origin,
        }),
      );
      setNote('Saved. New signups will be posted in this channel.');
    } catch (problem) {
      setError(messageOf(problem));
    }
    setBusy(false);
  }

  return (
    <form className="panel stack" onSubmit={save}>
      <h2>Posting signups to Discord</h2>
      {!settings.hasRaidHelperKey && (
        <p className="warn">
          First, run /apikey in your Discord server. Save the key in the Azure portal, under this
          site's Environment variables, as RAID_HELPER_KEY. Never paste it here.
        </p>
      )}
      <label>
        Discord channel or forum link
        <span className="muted">
          In Discord, right-click the channel or forum and choose Copy Link. For a forum, link the
          forum itself, not a thread in it.
        </span>
        <input
          required
          value={channelLink}
          placeholder="https://discord.com/channels/…"
          onChange={(e) => setChannelLink(e.target.value)}
        />
      </label>
      <label>
        A Raid-Helper signup to copy
        <span className="muted">
          New signups use the same class list and leader as this one. Any earlier signup from your
          server works.
        </span>
        <input
          required
          value={eventLink}
          placeholder="https://raid-helper.xyz/event/…"
          onChange={(e) => setEventLink(e.target.value)}
        />
      </label>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="main start" disabled={busy}>
        {busy ? 'Saving…' : 'Save Discord setup'}
      </button>
      {note && <p role="status">{note}</p>}
      <p className="muted">
        {settings.hasDiscordWebhook ? (
          'Posting rosters is set up.'
        ) : (
          <>
            Posting rosters needs its own{' '}
            <a href="https://github.com/dogshep/lcaddon/blob/main/docs/azure-setup.md#let-the-planner-post-rosters">
              setup steps
            </a>
            , once.
          </>
        )}
      </p>
    </form>
  );
}
