import { easternDate, type NightSummary, shortDate, weekOf } from '@raid/shared';
import { type FormEvent, useState } from 'react';
import { api, messageOf } from '../api.ts';
import { raidDate, raidTime } from '../format.ts';
import {
  fromLocalInput,
  type RaidDraft,
  RaidsForm,
  toLocalInput,
  toRaidInput,
} from './RaidsForm.tsx';

/** Titles usually hold the date already. */
const nightLabel = ({ title, startTime }: NightSummary) =>
  title.includes(shortDate(startTime)) ? title : `${title}, ${shortDate(startTime)}`;

/** Posts the Raid-Helper signup and makes its softres.it sheet, after a preview. */
export function PostNight(props: {
  name: string;
  channelLink: string;
  raids: RaidDraft[];
  setRaids: (raids: RaidDraft[]) => void;
  nights: NightSummary[];
}) {
  const { name, channelLink, raids, setRaids, nights } = props;
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<string>();
  // In a forum, Raid-Helper names the thread after the title, so each night needs its own.
  const title = typedTitle ?? (startTime ? `${name}, ${shortDate(startTime)}` : name);
  const [text, setText] = useState('');
  const [pickedSheet, setPickedSheet] = useState<string | null>(null);
  const [reserveLimit, setReserveLimit] = useState(2);
  const [discordLogin, setDiscordLogin] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const typeId = raids[0]?.typeId;
  // Thursday continues Tuesday's raid, so it uses the same sheet unless an officer says otherwise.
  const sameWeek = startTime
    ? nights.filter(
        (n) =>
          weekOf(n.startTime) === weekOf(startTime) &&
          n.raids.some((r) => r.typeId === typeId && r.sheetId),
      )
    : [];
  const shared = sameWeek.find((n) => n.id === pickedSheet);
  const sheet =
    pickedSheet === 'new' || pickedSheet === 'none' || shared
      ? (pickedSheet as string)
      : (sameWeek[0]?.id ?? 'new');
  const sheetNight = sameWeek.find((n) => n.id === sheet);

  const already =
    startTime &&
    nights.find(
      (n) =>
        easternDate(n.startTime) === easternDate(startTime) &&
        n.raids.some((r) => r.typeId === typeId),
    );

  async function post(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!preview) {
      setPreview(true);
      return;
    }
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>('POST', 'nights/post', {
        title,
        startTime,
        text,
        raids: raids.map((r) => {
          const { sheetLink: _, ...raid } = toRaidInput(r);
          return raid;
        }),
        sheet:
          sheet === 'new'
            ? { kind: 'new', reserveLimit, discordLogin }
            : sheet === 'none'
              ? { kind: 'none' }
              : { kind: 'night', nightId: sheet },
      });
      location.href = `/night/${id}`;
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  }

  const alert = error && (
    <p className="problem" role="alert">
      {error}
    </p>
  );

  if (preview && startTime) {
    return (
      <form className="stack" onSubmit={post}>
        <h3>Check before posting</h3>
        <dl className="preview">
          <dt>Signup</dt>
          <dd>{title}</dd>
          <dt>Starts</dt>
          <dd>
            {raidDate(startTime)}, {raidTime(startTime)}
          </dd>
          <dt>Channel</dt>
          <dd>
            <a href={channelLink} target="_blank" rel="noreferrer">
              Open in Discord
            </a>
          </dd>
          <dt>Raids</dt>
          <dd>{raids.map((r) => r.name).join(', ')}</dd>
          <dt>Sheet</dt>
          <dd>
            {sheetNight
              ? `Same as ${nightLabel(sheetNight)}`
              : sheet === 'none'
                ? 'None'
                : `New, ${reserveLimit} per character${discordLogin ? ', Discord sign-in required' : ''}`}
          </dd>
          {text.trim() && (
            <>
              <dt>Text</dt>
              <dd className="as-typed">{text.trim()}</dd>
            </>
          )}
        </dl>
        {already && (
          <p className="warn">
            <a href={`/night/${already.id}`}>{already.title}</a> is already planned for that day.
            This posts another signup.
          </p>
        )}
        {alert}
        <div className="row">
          <button type="submit" className="main" disabled={busy}>
            {busy ? 'Posting…' : 'Post to Discord'}
          </button>
          <button type="button" disabled={busy} onClick={() => setPreview(false)}>
            Go back
          </button>
        </div>
      </form>
    );
  }

  return (
    <form className="stack" onSubmit={post}>
      <label>
        Title
        <input
          required
          maxLength={80}
          value={title}
          onChange={(e) => setTypedTitle(e.target.value)}
        />
      </label>
      <label>
        Raid starts (your time)
        <input
          required
          type="datetime-local"
          value={toLocalInput(startTime)}
          onChange={(e) => setStartTime(fromLocalInput(e.target.value))}
        />
      </label>
      <label>
        softres.it sheet
        <select value={sheet} onChange={(e) => setPickedSheet(e.target.value)}>
          {sameWeek.map((n) => (
            <option key={n.id} value={n.id}>
              Same as {nightLabel(n)}
            </option>
          ))}
          <option value="new">Make a new sheet</option>
          <option value="none">No sheet</option>
        </select>
      </label>
      <details>
        <summary>More options</summary>
        <div className="stack">
          <label>
            Extra text for the signup
            <textarea
              rows={3}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {sheet === 'new' && (
            <>
              <label>
                Reserves per character
                <input
                  type="number"
                  required
                  min={1}
                  max={10}
                  value={reserveLimit || ''}
                  onChange={(e) => setReserveLimit(Number(e.target.value))}
                />
              </label>
              <div className="checks">
                <label>
                  <input
                    type="checkbox"
                    checked={discordLogin}
                    onChange={(e) => setDiscordLogin(e.target.checked)}
                  />
                  Raiders must sign in with Discord to reserve
                </label>
              </div>
            </>
          )}
          <RaidsForm raids={raids} onChange={setRaids} noSheets />
        </div>
      </details>
      {alert}
      <button type="submit" className="main start">
        Preview
      </button>
    </form>
  );
}
