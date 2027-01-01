import { type NightView, type Signup, videoLink } from '@raid/shared';
import { useState } from 'react';
import { byName } from '../format.ts';
import type { Send } from './Tools.tsx';

const OTHER = 'other';

/** YouTube recordings of the night. Officers add and remove them, and reviewers only watch. */
export function Vods(props: {
  view: NightView;
  people: Map<string, Signup>;
  /** Names of the raids a person was in. */
  raidsOf: (person: string) => string[];
  send: Send;
  onClose: () => void;
}) {
  const { view, people, raidsOf, send, onClose } = props;
  const path = `nights/${view.night.id}/vods`;
  const officer = view.officer !== null;
  const [who, setWho] = useState('');
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);

  const change = async (...what: Parameters<Send>) => {
    setBusy(true);
    const worked = await send(...what);
    setBusy(false);
    return worked;
  };
  async function add() {
    const person = who === OTHER ? null : who;
    if (await change('POST', path, { link, person, name: person ? '' : name })) {
      setWho('');
      setName('');
      setLink('');
    }
  }

  const vods = (view.officer?.vods ?? view.reviewer?.vods ?? [])
    .map((vod) => ({
      ...vod,
      spec: people.get(vod.person ?? ''),
      raids: vod.person ? raidsOf(vod.person).join(', ') : '',
    }))
    .sort(
      (a, b) =>
        // Whoever has no raid comes last.
        Number(!a.raids) - Number(!b.raids) ||
        a.raids.localeCompare(b.raids) ||
        a.name.localeCompare(b.name) ||
        a.at.localeCompare(b.at),
    );
  /** Two parts by one person need names that differ. */
  const labels = vods.map(({ name: whose }, i) => {
    const part = vods.slice(0, i + 1).filter((v) => v.name === whose).length;
    return vods.filter((v) => v.name === whose).length > 1 ? `${whose}, VOD ${part}` : whose;
  });

  return (
    <section className="panel stack" aria-label="VODs">
      <div className="top">
        <h2>VODs</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="muted">Only officers and reviewers see these.</p>
      {vods.length === 0 && <p>Nobody’s VOD is here yet.</p>}
      {vods.length > 0 && (
        <ul className="vods">
          {vods.map(({ videoId, spec, raids }, i) => (
            <li key={videoId}>
              <span>
                <a href={videoLink(videoId)} target="_blank" rel="noreferrer">
                  {labels[i]}
                </a>{' '}
                <span className="muted">
                  {[raids, spec?.className && `${spec.spec} ${spec.className}`]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </span>
              {officer && (
                <button
                  type="button"
                  aria-label={`Remove ${labels[i]}`}
                  disabled={busy}
                  onClick={() => change('DELETE', `${path}/${videoId}`, undefined)}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {officer && (
        <form
          className="stack"
          aria-label="Add a VOD"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <h3>Add a VOD</h3>
          <label>
            Whose VOD
            <select required value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Choose a person</option>
              {byName([...people.values()]).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value={OTHER}>Someone else</option>
            </select>
          </label>
          {who === OTHER && (
            <label>
              Their name
              <input
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label>
            YouTube link
            <input
              required
              maxLength={500}
              value={link}
              placeholder="https://youtu.be/…"
              onChange={(e) => setLink(e.target.value)}
            />
          </label>
          <p className="muted">
            The video should be Unlisted on YouTube. Officers can’t open a Private one.
          </p>
          <button type="submit" className="main start" disabled={busy}>
            Add VOD
          </button>
        </form>
      )}
    </section>
  );
}
